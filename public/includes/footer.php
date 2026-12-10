<footer id="footer">
  <div class="borderFooter"></div>
  <div class="footerInner">
    <div class="footerGrid">
      <div class="footerBrand">
        <a class="footerLogo" aria-label="Zur Startseite" href="/"
          ><img src="/images/logo.svg" alt="" width="95" height="56"
        /></a>
        <div>
          <p class="footerName">Marwin Ritschel</p>
          <p class="footerTagline">Design · 3D · Frontend</p>
          <p class="footerTagline">Offen für eine Stelle oder ein Praktikum</p>
        </div>
      </div>

      <nav class="footerCol" aria-labelledby="footerNavLabel">
        <p class="footerLabel" id="footerNavLabel">Seiten</p>
        <ul class="footerList">
          <li><a class="link" href="/">Start</a></li>
          <li><a class="link" href="/ueber-mich">Über mich</a></li>
          <li><a class="link" href="/projekte">Projekte</a></li>
          <li><a class="link" href="/kontakt">Kontakt</a></li>
        </ul>
      </nav>

      <div class="footerCol">
        <p class="footerLabel" id="footerContactLabel">Kontakt</p>
        <ul class="footerList footerContact" aria-labelledby="footerContactLabel">
          <li>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="currentColor">
              <path d="M1.75 2h12.5c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0 1 14.25 14H1.75A1.75 1.75 0 0 1 0 12.25v-8.5C0 2.784.784 2 1.75 2ZM1.5 12.251c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V5.809L8.38 9.397a.75.75 0 0 1-.76 0L1.5 5.809v6.442Zm13-8.181v-.32a.25.25 0 0 0-.25-.25H1.75a.25.25 0 0 0-.25.25v.32L8 7.88Z"></path>
            </svg>
            <a class="link" href="mailto:contact@marwin-ritschel.de">contact@marwin-ritschel.de</a>
          </li>
          <li>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"></path>
            </svg>
            <a class="link" href="https://github.com/PoweredBySalt" target="_blank" rel="noopener noreferrer">GitHub</a>
          </li>
          <li>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="currentColor">
              <path d="M0 1.146C0 .513.526 0 1.175 0h13.65C15.474 0 16 .513 16 1.146v13.708c0 .633-.526 1.146-1.175 1.146H1.175C.526 16 0 15.487 0 14.854V1.146zm4.943 12.248V6.169H2.542v7.225h2.401zm-1.2-8.212c.837 0 1.358-.554 1.358-1.248-.015-.709-.52-1.248-1.342-1.248-.822 0-1.359.54-1.359 1.248 0 .694.521 1.248 1.327 1.248h.016zm4.908 8.212V9.359c0-.216.016-.432.08-.586.173-.431.568-.878 1.232-.878.869 0 1.216.662 1.216 1.634v3.865h2.401V9.25c0-2.22-1.184-3.252-2.764-3.252-1.274 0-1.845.7-2.165 1.193v.025h-.016a5.54 5.54 0 0 1 .016-.025V6.169h-2.4c.03.678 0 7.225 0 7.225h2.4z"></path>
            </svg>
            <a class="link" href="https://www.linkedin.com/in/marwin-ritschel/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
          </li>
        </ul>
      </div>
    </div>

    <div class="footerBottom">
      <p>© <?= date("Y") ?> Marwin Ritschel</p>
      <ul class="footerLegal" aria-label="Rechtliches">
        <li><a class="link" href="/impressum">Impressum</a></li>
        <li><a class="link" href="/datenschutz">Datenschutz</a></li>
      </ul>
    </div>
  </div>
</footer>
<!-- "Nach oben": erscheint nach dem Scrollen, javascript/toTop.js -->
<button type="button" class="buttonTertiary toTop" data-text="Nach oben ↑" aria-label="Nach oben">
  <span class="toTopWord">Nach oben </span><span aria-hidden="true">↑</span>
</button>
