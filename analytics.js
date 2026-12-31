// Counts visits on the live site. No course, grade or transcript text is ever passed to it.
if (location.hostname === "arihant25.github.io") {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag("js", new Date());
  gtag("config", "G-GS532MEX1D", {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // IMS links can carry session details after the "?", so only the address before it is kept.
    page_referrer: document.referrer.split(/[?#]/)[0],
  });
  const tag = document.createElement("script");
  tag.async = true;
  tag.src = "https://www.googletagmanager.com/gtag/js?id=G-GS532MEX1D";
  document.head.append(tag);
}
