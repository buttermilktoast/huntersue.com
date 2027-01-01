// The photo viewer’s HTML.
export default `<div class="lightbox" id="lightbox" hidden role="dialog" aria-modal="true" aria-labelledby="lb-caption">
  <button class="round lb-close" id="lb-close" type="button" aria-label="Close photo">✕</button>
  <p class="lb-note" id="lb-note" role="status" aria-live="polite"></p>
  <figure class="lb-polaroid" id="lb-figure">
    <div class="lb-photo" id="lb-photo">
      <img id="lb-img" alt="" draggable="false">
      <video id="lb-video" hidden playsinline controls preload="none"></video>
    </div>
    <figcaption><span id="lb-caption"></span><span class="date" id="lb-date"></span></figcaption>
  </figure>
  <div class="lb-meta">
    <p id="lb-place"></p>
    <div class="lb-row" id="lb-row">
      <button class="round lb-step" id="lb-prev" type="button" aria-label="Previous photo"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 4l-6 6 6 6"/></svg></button>
      <output id="lb-count"></output>
      <button class="round lb-step" id="lb-next" type="button" aria-label="Next photo"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 4l6 6-6 6"/></svg></button>
    </div>
  </div>
</div>
`;
