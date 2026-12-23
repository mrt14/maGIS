/* maGIS: geser cuplikan layar di beranda.html. Tanpa ini pun cuplikan tetap bisa digulir. */
(function () {
  "use strict";
  var t = document.getElementById("track");
  function go(step) {
    var n = t.children.length, w = t.clientWidth, i = Math.round(t.scrollLeft / w);
    t.scrollTo({ left: ((i + step + n) % n) * w, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  document.getElementById("slide-prev").addEventListener("click", function () { go(-1); });
  document.getElementById("slide-next").addEventListener("click", function () { go(1); });
})();
