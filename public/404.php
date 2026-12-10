<?php
// Apache serves this page for unknown URLs (ErrorDocument 404 in .htaccess),
// dev-router.php does the same locally. The status stays 404 either way.
http_response_code(404);
$page_title = "Seite nicht gefunden | Marwin Ritschel";
$page_robots = "noindex";
require __DIR__ . "/includes/head.php";
?>

  <body>
    <?php require __DIR__ . "/includes/header.php"; ?>
    <main id="main">
      <section class="messagePage">
        <h1>Seite nicht gefunden</h1>
        <p>Diese Seite gibt es leider nicht (mehr). Vielleicht hilft einer dieser Links weiter.</p>
        <div class="messageActions">
          <a href="/" class="buttonPrimary" data-text="Zur Startseite">Zur Startseite</a>
          <a href="/projekte" class="buttonTertiary" data-text="Projekte ansehen">Projekte ansehen</a>
        </div>
      </section>
    </main>
    <?php require __DIR__ . "/includes/footer.php"; ?>
  </body>
</html>
