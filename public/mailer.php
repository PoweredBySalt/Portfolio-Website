<?php

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

require __DIR__ . '/PHPMailer/src/Exception.php';
require __DIR__ . '/PHPMailer/src/PHPMailer.php';
require __DIR__ . '/PHPMailer/src/SMTP.php';

// Spam protection
const MIN_FILL_SECONDS = 3; // a form sent faster than this is from a bot
const RATE_LIMIT_COUNT = 5; // messages per IP address ...
const RATE_LIMIT_WINDOW = 3600; // ... within this many seconds
const MAX_FORM_AGE = 86400; // a signed form_time older than this (seconds) is rejected

// Field name => maximum length. Keep in sync with maxlength in index.php.
const FIELDS = [
    "name" => 100,
    "nachname" => 100,
    "firma" => 100,
    "email" => 254,
    "betreff" => 200,
    "nachricht" => 5000,
];
const OPTIONAL_FIELDS = ["firma"];

const SMTP_TIMEOUT = 20; // seconds; PHPMailer's default of 300 would hang the request

/*
 * Ends the request with a status from includes/contact_messages.php or
 * "gesendet". contact.js asks for JSON; a plain form post is redirected to
 * /sent, or back to the form with ?formular=<status>.
 */
function finish($status, $http_code = 200)
{
    $wants_json = strpos($_SERVER["HTTP_ACCEPT"] ?? "", "application/json") !== false;

    if ($wants_json) {
        $messages = require __DIR__ . "/includes/contact_messages.php";
        http_response_code($http_code);
        header("Content-Type: application/json; charset=utf-8");
        echo json_encode([
            "status" => $status,
            "message" => $messages[$status] ?? "",
        ]);
    } elseif ($status === "gesendet") {
        header("Location: /sent", true, 303);
    } else {
        header("Location: /kontakt?formular=" . $status, true, 303);
    }
    exit;
}

// Allows RATE_LIMIT_COUNT messages per IP address and window. The address is
// only stored as a keyed hash ($secret stays in config.php, so it can't be
// brute-forced), in the server's temp folder. Files older than the window are
// deleted. If the folder cannot be written, nobody is blocked.
function rate_limit_file($ip, $secret)
{
    return sys_get_temp_dir() . "/kontakt_" . hash_hmac("sha256", $ip, $secret) . ".json";
}

// Deletes files whose window has passed. A file is only deleted while the
// cleanup holds its lock (LOCK_NB: a file another request holds is skipped),
// and age and identity are checked after taking the lock, because the file may
// have been written or replaced in between. open_rate_limit() also checks that
// the file it locked is still the one on disk.
function delete_old_rate_limit_files()
{
    foreach (glob(sys_get_temp_dir() . "/kontakt_*.json") ?: [] as $old_file) {
        $handle = @fopen($old_file, "r");
        if ($handle === false) {
            continue;
        }
        if (flock($handle, LOCK_EX | LOCK_NB)) {
            clearstatcache(true, $old_file);
            $on_disk = @stat($old_file);
            $locked = fstat($handle);
            if (
                $on_disk !== false &&
                $on_disk["ino"] === $locked["ino"] &&
                time() - $locked["mtime"] > RATE_LIMIT_WINDOW
            ) {
                @unlink($old_file);
            }
        }
        fclose($handle);
    }
}

// Opens this address's file and locks it exclusively until the request ends
// (exit closes the handle), so parallel requests from one address are handled
// one after the other and can't all pass the check before any is recorded.
// Returns [handle, timestamps within the window], or null if the file can't be
// used.
function open_rate_limit($ip, $secret)
{
    $now = time();
    $file = rate_limit_file($ip, $secret);

    delete_old_rate_limit_files();

    // The file may be deleted by the cleanup while we wait for the lock; then
    // the lock is on a file that no longer exists, so open it again.
    for ($try = 0; $try < 5; $try++) {
        $handle = @fopen($file, "c+");
        if ($handle === false || !flock($handle, LOCK_EX)) {
            return null;
        }
        clearstatcache(true, $file);
        $on_disk = @stat($file);
        if ($on_disk !== false && $on_disk["ino"] === fstat($handle)["ino"]) {
            break;
        }
        fclose($handle);
        $handle = null;
    }
    if ($handle === null) {
        return null;
    }

    $times = json_decode((string) stream_get_contents($handle), true);
    $times = array_values(array_filter(
        is_array($times) ? $times : [],
        fn($time) => is_int($time) && $now - $time < RATE_LIMIT_WINDOW
    ));

    return [$handle, $times];
}

// Called after a successful send, so failed SMTP attempts don't use up the limit.
function record_send($handle, $times)
{
    $times[] = time();
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, json_encode($times));
    fflush($handle);
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Location: /kontakt");
    exit;
}

// Honeypot: the "website" field is hidden from people, only bots fill it in.
// Pretend success so they don't retry.
if (($_POST["website"] ?? "") !== "") {
    finish("gesendet");
}

// Zugangsdaten liegen außerhalb des Web-Roots
$config_file = __DIR__ . '/../config.php';
if (!is_file($config_file)) {
    error_log("Kontaktformular: config.php fehlt");
    finish("fehler", 500);
}
$config = require $config_file;
if (!is_array($config) || !is_string($config["smtp_password"] ?? null) || $config["smtp_password"] === "") {
    error_log("Kontaktformular: smtp_password fehlt in config.php");
    finish("fehler", 500);
}
// Key for form_sig and the IP hash. Separate from the SMTP password, because
// form_sig is public (every visitor gets a signed value) and would let someone
// guess the password offline.
$form_key = $config["form_key"] ?? null;
if (!is_string($form_key) || strlen($form_key) < 32) {
    error_log("Kontaktformular: form_key fehlt oder ist zu kurz (mind. 32 Zeichen) in config.php");
    finish("fehler", 500);
}
// Address the form logs in with, sends from and delivers to
$contact_address = $config["contact_address"] ?? null;
if (!is_string($contact_address) || filter_var($contact_address, FILTER_VALIDATE_EMAIL) === false) {
    error_log("Kontaktformular: contact_address fehlt oder ist ungültig in config.php");
    finish("fehler", 500);
}

// form_time is signed by index.php, so a bot can't fake an old timestamp
$form_time = filter_var($_POST["form_time"] ?? "", FILTER_VALIDATE_INT);
$form_sig = $_POST["form_sig"] ?? "";
if (
    $form_time === false ||
    $form_time > time() ||
    !is_string($form_sig) ||
    !hash_equals(hash_hmac("sha256", "form_time|" . $form_time, $form_key), $form_sig)
) {
    finish("eingabe", 422);
}
if (time() - $form_time > MAX_FORM_AGE) {
    finish("abgelaufen", 422);
}
if (time() - $form_time < MIN_FILL_SECONDS) {
    finish("zu_schnell", 422);
}

$values = [];
foreach (FIELDS as $field => $max_length) {
    $value = $_POST[$field] ?? "";
    if (!is_string($value)) {
        finish("eingabe", 422);
    }
    // Browsers submit line breaks as \r\n but count them as one character in maxlength
    $value = trim(str_replace(["\r\n", "\r"], "\n", $value));
    $is_missing = $value === "" && !in_array($field, OPTIONAL_FIELDS, true);
    if ($is_missing || mb_strlen($value) > $max_length) {
        finish("eingabe", 422);
    }
    $values[$field] = $value;
}

if (!filter_var($values["email"], FILTER_VALIDATE_EMAIL) || ($_POST["dse"] ?? "") !== "1") {
    finish("eingabe", 422);
}

$ip = $_SERVER["REMOTE_ADDR"] ?? "";
$rate_limit = open_rate_limit($ip, $form_key);
if ($rate_limit !== null && count($rate_limit[1]) >= RATE_LIMIT_COUNT) {
    finish("zu_viele", 429);
}

$mail = new PHPMailer(true);

try {
    $mail->isSMTP();
    $mail->SMTPAuth = true;

    $mail->Host = "smtp.strato.com";
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
    $mail->Port = 465;
    $mail->Timeout = SMTP_TIMEOUT;
    $mail->CharSet = PHPMailer::CHARSET_UTF8;

    $mail->Username = $contact_address;
    $mail->Password = $config["smtp_password"];

    $full_name = $values["name"] . " " . $values["nachname"];
    $mail->setFrom($contact_address, "Kontaktaufnahme von: " . $full_name);
    $mail->addAddress($contact_address, "Contact");
    $mail->addReplyTo($values["email"], $full_name);

    $mail->Subject = $values["betreff"];

    $mail->Body = "Name:  " . $values["name"] .
        "\n" .
        "Nachname:  " . $values["nachname"] .
        "\n" .
        "Firma:  " . $values["firma"] .
        "\n" .
        "Email:  " . $values["email"] .
        "\n" .
        "\n" .
        "\n" .
        "Betreff:  " . $values["betreff"] .
        "\n" .
        "\n" . "Nachricht:" .
        "\n" .
        "\n" .
        $values["nachricht"];

    $mail->send();
} catch (Exception $e) {
    error_log("Kontaktformular: " . $mail->ErrorInfo);
    finish("fehler", 500);
}

if ($rate_limit !== null) {
    record_send($rate_limit[0], $rate_limit[1]);
}
finish("gesendet");
