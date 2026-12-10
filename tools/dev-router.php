<?php
/*
 * Local development only, run from the repository folder:
 *   php -S localhost:8000 -t public tools/dev-router.php
 * PHP's built-in server ignores .htaccess, so this mimics its rewrites:
 * /impressum serves impressum.php, /impressum.html redirects to /impressum,
 * /kontakt (and the other section URLs) serve index.php.
 * /sandbox/... serves the local test pages in sandbox/ (outside the web root,
 * so they are never uploaded).
 */
if (PHP_SAPI !== "cli-server") {
    http_response_code(404);
    exit;
}

$root = dirname(__DIR__) . "/public";
$path = rawurldecode(parse_url($_SERVER["REQUEST_URI"], PHP_URL_PATH));
$file = $root . $path;

// Sandbox: PHP pages are run, other files are sent with a matching type
if (preg_match('#^/sandbox/(.*)$#', $path, $match) && !str_contains($match[1], "..")) {
    $sandboxFile = dirname(__DIR__) . "/sandbox/" . $match[1];
    if (is_file($sandboxFile . ".php")) {
        $sandboxFile .= ".php";
    }
    if (!is_file($sandboxFile)) {
        http_response_code(404);
        require $root . "/404.php";
        return true;
    }
    if (str_ends_with($sandboxFile, ".php")) {
        require $sandboxFile;
        return true;
    }
    $types = ["css" => "text/css", "js" => "text/javascript", "json" => "application/json", "txt" => "text/plain", "png" => "image/png", "webp" => "image/webp", "jpg" => "image/jpeg", "svg" => "image/svg+xml"];
    $extension = pathinfo($sandboxFile, PATHINFO_EXTENSION);
    $type = $types[$extension] ?? "application/octet-stream";
    header("Content-Type: " . $type . (str_starts_with($type, "text/") || $type === "application/json" ? "; charset=utf-8" : ""));
    readfile($sandboxFile);
    return true;
}

if (preg_match('#^/index(\.php|\.html)?$#', $path)) {
    header("Location: /", true, 301);
    exit;
}

if (preg_match('#^(.+)\.html$#', $path, $match) && !is_file($file)) {
    header("Location: " . $match[1], true, 301);
    exit;
}

// Section URLs of the start page (keep in sync with .htaccess)
if (preg_match('#^/(ueber-mich|projekte|kontakt)/?$#', $path)) {
    require $root . "/index.php";
    return true;
}

if (is_file($file . ".php")) {
    require $file . ".php";
    return true;
}

// Existing files and "/" (index.php) are served by the built-in server
// (its document root is public/, set with -t).
if ($path === "/" || is_file($file)) {
    return false;
}

// Like Apache: anything else does not exist and gets 404.php (ErrorDocument
// in .htaccess). The built-in server would otherwise answer with index.php.
require $root . "/404.php";
return true;
