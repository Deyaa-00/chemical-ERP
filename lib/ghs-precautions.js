// النصوص الرسمية لعبارات الوقاية (P-Statements) حسب النظام المنسّق عالمياً GHS
// (الأمم المتحدة، Rev. 9). PubChem يعطينا الأكواد فقط (مثل P403+P233)، فنترجمها
// هنا إلى نصّها الرسمي قبل إرسالها لمساعد السلامة، حتى يشرح معنى موثّقاً
// بدل أن يخمّن معنى الكود (وهذا يقلّل "الهلوسة" خصوصاً في النماذج المحلية الصغيرة).
// المقاطع بين قوسين [...] في النص الرسمي تُترك عامة لأن تفاصيلها تحددها الشركة المصنّعة.

export const PRECAUTION_TEXTS = {
  // عامة
  P101: "If medical advice is needed, have product container or label at hand.",
  P102: "Keep out of reach of children.",
  P103: "Read carefully and follow all instructions.",

  // الوقاية (Prevention)
  P201: "Obtain special instructions before use.",
  P202: "Do not handle until all safety precautions have been read and understood.",
  P210: "Keep away from heat, hot surfaces, sparks, open flames and other ignition sources. No smoking.",
  P211: "Do not spray on an open flame or other ignition source.",
  P220: "Keep away from clothing and other combustible materials.",
  P222: "Do not allow contact with air.",
  P223: "Do not allow contact with water.",
  P231: "Handle and store contents under inert gas.",
  P232: "Protect from moisture.",
  P233: "Keep container tightly closed.",
  P234: "Keep only in original packaging.",
  P235: "Keep cool.",
  P240: "Ground and bond container and receiving equipment.",
  P241: "Use explosion-proof electrical, ventilating and lighting equipment.",
  P242: "Use non-sparking tools.",
  P243: "Take action to prevent static discharges.",
  P244: "Keep valves and fittings free from oil and grease.",
  P250: "Do not subject to grinding, shock or friction.",
  P251: "Do not pierce or burn, even after use.",
  P260: "Do not breathe dust, fume, gas, mist, vapours or spray.",
  P261: "Avoid breathing dust, fume, gas, mist, vapours or spray.",
  P262: "Do not get in eyes, on skin, or on clothing.",
  P263: "Avoid contact during pregnancy and while nursing.",
  P264: "Wash hands thoroughly after handling.",
  P265: "Do not touch eyes.",
  P270: "Do not eat, drink or smoke when using this product.",
  P271: "Use only outdoors or in a well-ventilated area.",
  P272: "Contaminated work clothing should not be allowed out of the workplace.",
  P273: "Avoid release to the environment.",
  P280: "Wear protective gloves, protective clothing, eye protection and face protection.",
  P282: "Wear cold insulating gloves and either face shield or eye protection.",
  P283: "Wear fire resistant or flame retardant clothing.",
  P284: "In case of inadequate ventilation wear respiratory protection.",

  // الاستجابة (Response)
  P301: "IF SWALLOWED:",
  P302: "IF ON SKIN:",
  P303: "IF ON SKIN (or hair):",
  P304: "IF INHALED:",
  P305: "IF IN EYES:",
  P306: "IF ON CLOTHING:",
  P308: "IF exposed or concerned:",
  P310: "Immediately call a POISON CENTER or doctor.",
  P311: "Call a POISON CENTER or doctor.",
  P312: "Call a POISON CENTER or doctor if you feel unwell.",
  P313: "Get medical advice or attention.",
  P314: "Get medical advice or attention if you feel unwell.",
  P315: "Get immediate medical advice or attention.",
  P316: "Get emergency medical help immediately.",
  P317: "Get medical help.",
  P318: "If exposed or concerned, get medical advice.",
  P319: "Get medical help if you feel unwell.",
  P320: "Specific treatment is urgent (see label).",
  P321: "Specific treatment (see label).",
  P330: "Rinse mouth.",
  P331: "Do NOT induce vomiting.",
  P332: "If skin irritation occurs:",
  P333: "If skin irritation or rash occurs:",
  P334: "Immerse in cool water or wrap in wet bandages.",
  P335: "Brush off loose particles from skin.",
  P336: "Thaw frosted parts with lukewarm water. Do not rub affected area.",
  P337: "If eye irritation persists:",
  P338: "Remove contact lenses, if present and easy to do. Continue rinsing.",
  P340: "Remove person to fresh air and keep comfortable for breathing.",
  P342: "If experiencing respiratory symptoms:",
  P351: "Rinse cautiously with water for several minutes.",
  P352: "Wash with plenty of water.",
  P353: "Rinse skin with water or shower.",
  P354: "Immediately rinse with water for several minutes.",
  P360: "Rinse immediately contaminated clothing and skin with plenty of water before removing clothes.",
  P361: "Take off immediately all contaminated clothing.",
  P362: "Take off contaminated clothing.",
  P363: "Wash contaminated clothing before reuse.",
  P364: "And wash it before reuse.",
  P370: "In case of fire:",
  P371: "In case of major fire and large quantities:",
  P372: "Explosion risk.",
  P373: "DO NOT fight fire when fire reaches explosives.",
  P375: "Fight fire remotely due to the risk of explosion.",
  P376: "Stop leak if safe to do so.",
  P377: "Leaking gas fire: Do not extinguish, unless leak can be stopped safely.",
  P378: "Use a suitable extinguishing agent to extinguish.",
  P380: "Evacuate area.",
  P381: "In case of leakage, eliminate all ignition sources.",
  P390: "Absorb spillage to prevent material damage.",
  P391: "Collect spillage.",

  // التخزين (Storage)
  P401: "Store in accordance with local regulations.",
  P402: "Store in a dry place.",
  P403: "Store in a well-ventilated place.",
  P404: "Store in a closed container.",
  P405: "Store locked up.",
  P406: "Store in a corrosion resistant container with a resistant inner liner.",
  P407: "Maintain air gap between stacks or pallets.",
  P410: "Protect from sunlight.",
  P411: "Store at temperatures not exceeding the limit stated by the manufacturer.",
  P412: "Do not expose to temperatures exceeding 50 °C.",
  P413: "Store bulk masses at temperatures not exceeding the limit stated by the manufacturer.",
  P420: "Store separately.",

  // التخلّص (Disposal)
  P501: "Dispose of contents and container in accordance with local regulations.",
  P502: "Refer to manufacturer or supplier for information on recovery or recycling.",
};

// "P403+P233" ← "P403+P233: Store in a well-ventilated place. Keep container tightly closed."
// إن لم يكن الكود معروفاً يُترك الكود وحده (دون تخمين معناه)
export function describePrecaution(code) {
  const parts = code.split("+").map((part) => PRECAUTION_TEXTS[part.trim()]);
  if (parts.some((text) => !text)) return code;
  return `${code}: ${parts.join(" ")}`;
}
