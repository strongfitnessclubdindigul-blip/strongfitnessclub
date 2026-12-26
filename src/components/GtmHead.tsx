const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || "GTM-N23G3ZLJ";

/**
 * Google Tag Manager loader, rendered inside <head> on every page.
 *
 * - Consent Mode v2: every kind of storage starts as "denied", so Google sets no cookies
 *   until the visitor taps "Allow" (components/Analytics.tsx sends the update). A choice
 *   saved from an earlier visit is applied before Tag Manager starts.
 * - Stops on /admin, /card, /receipt and /checkin: those pages and their addresses hold member data.
 * - The container (about 185 KB) downloads once the page has finished loading and is idle, or
 *   on the first scroll, tap or key press, so it never delays what the visitor sees. Events
 *   pushed before that wait in dataLayer and are sent when it arrives.
 * - Google Analytics 4 is a tag inside the container; do not add it here as well.
 */
const loader = `(function(w,d,l,i){
if(/^\\/(admin|card|receipt|checkin)(\\/|$)/.test(location.pathname))return;
w[l]=w[l]||[];w.gtag=function(){w[l].push(arguments)};
var v;try{v=localStorage.getItem('sfc-consent')}catch(e){}
d.documentElement.dataset.consent=v||'ask';var c=v==='granted'?v:'denied';
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:c});
gtag('js',new Date());
w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});
var done,ev=['pointerdown','keydown','scroll'];
function go(){if(done)return;done=1;ev.forEach(function(e){w.removeEventListener(e,go)});
var s=d.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id='+i;d.head.appendChild(s)}
ev.forEach(function(e){w.addEventListener(e,go,{passive:true})});
function idle(){w.requestIdleCallback?w.requestIdleCallback(go,{timeout:2000}):setTimeout(go,300)}
d.readyState==='complete'?idle():w.addEventListener('load',idle);
})(window,document,'dataLayer','${GTM_ID}');`;

export function GtmHead() {
  return <script id="gtm" dangerouslySetInnerHTML={{ __html: loader }} />;
}
