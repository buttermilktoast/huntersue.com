// The balloon page’s HTML: bunting, heading, present and buttons. index.js adds the balloons.
export default `<div class="bl-app" id="bl-app">
  <div class="bl-sky" aria-hidden="true"><i></i><i></i><i></i></div>
  <svg class="bl-bunting" viewBox="0 0 400 46" preserveAspectRatio="none" aria-hidden="true"><path d="M-4 4Q100 34 200 14T404 6" /><polygon points="-2,4.6 17,5.6 7.5,25.6" fill="#e5383b"/><polygon points="27,11.9 46,12.9 36.1,32.9" fill="#ffd84d"/><polygon points="55,17.2 74,18.2 64.7,38.2" fill="#1f9e6e"/><polygon points="84,20.6 103,21.6 93.3,41.6" fill="#ffffff"/><polygon points="112,22.0 131,23.0 121.9,43.0" fill="#ec4f93"/><polygon points="141,21.4 160,22.4 150.5,42.4" fill="#e5383b"/><polygon points="170,18.9 189,19.9 179.1,39.9" fill="#ffd84d"/><polygon points="198,14.3 217,15.3 207.7,35.3" fill="#1f9e6e"/><polygon points="227,9.3 246,10.3 236.3,30.3" fill="#ffffff"/><polygon points="255,5.5 274,6.5 264.9,26.5" fill="#ec4f93"/><polygon points="284,3.0 303,4.0 293.5,24.0" fill="#e5383b"/><polygon points="313,1.7 332,2.7 322.1,22.7" fill="#ffd84d"/><polygon points="341,1.6 360,2.6 350.7,22.6" fill="#1f9e6e"/><polygon points="370,2.9 389,3.9 379.3,23.9" fill="#ffffff"/><polygon points="398,5.4 417,6.4 407.9,26.4" fill="#ec4f93"/></svg>
  <header class="bl-mast">
    <p class="bl-greeting" id="bl-greeting"></p>
    <h1><span id="bl-title"></span> <span class="bl-year" id="bl-year"></span></h1>
    <p class="bl-where" id="bl-where"></p>
  </header>
  <button class="bl-round bl-chrome" id="bl-chrome" type="button" aria-pressed="false" aria-label="Hide the words and buttons" title="Hide the words and buttons">
    <svg class="expand" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5V3h4.5M12.5 3H17v4.5M17 12.5V17h-4.5M7.5 17H3v-4.5"/></svg>
    <svg class="collapse" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 3v4.5H3M17 7.5h-4.5V3M12.5 17v-4.5H17M3 12.5h4.5V17"/></svg>
  </button>

  <!-- One bunch at a time. index.js ties each balloon to the present; swipe for the next bunch. -->
  <section class="bl-stage" id="bl-stage" aria-roledescription="bunches of balloons" aria-label="Balloons"></section>
  <svg class="bl-gift" viewBox="0 0 120 84" aria-hidden="true">
    <ellipse cx="60" cy="79" rx="50" ry="5" class="shade"/>
    <rect x="18" y="36" width="84" height="42" rx="3" class="box"/><rect x="12" y="26" width="96" height="14" rx="3" class="lid"/>
    <rect x="53" y="26" width="14" height="52" class="band"/>
    <path d="M60 26C44 4 22 8 30 20c5 7 20 7 30 6 10 1 25 1 30-6 8-12-14-16-30 6Z" class="bow"/><circle cx="60" cy="24" r="6" class="knot"/>
  </svg>
  <p class="bl-hint" id="bl-hint"></p>
  <p class="bl-sr" id="bl-live" aria-live="polite"></p>

  <div class="bl-dock">
    <nav class="bl-months" id="bl-months" aria-label="Jump to a month" hidden></nav>
    <div class="bl-tools">
      <button class="bl-round bl-step" id="bl-prev" type="button" aria-label="Previous bunch"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4l-6 6 6 6"/></svg></button>
      <button class="bl-pill bl-gold" id="bl-card-btn" type="button" hidden><span id="bl-card-label">Our card</span></button>
      <button class="bl-pill" id="bl-all" type="button">All photos <span class="bl-new-count" id="bl-new-count" hidden></span></button>
      <button class="bl-round bl-step" id="bl-next" type="button" aria-label="Next bunch"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6"/></svg></button>
    </div>
  </div>
  <div class="bl-loading" id="bl-loading"><p>Blowing up the balloons…</p></div>
</div>
`;
