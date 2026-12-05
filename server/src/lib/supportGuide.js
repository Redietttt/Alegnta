// First-Hours Support Guide content.
//
// IMPORTANT: every clinical section below is a placeholder structure written for
// the project, NOT medically reviewed guidance. It deliberately contains no
// deadlines, dosages, treatment instructions or facility contact details, and
// every section is tagged `awaiting_clinical_review` until qualified Ethiopian
// clinicians and GBV specialists supply and approve the wording. The API never
// presents this text as clinical advice.

export const REVIEW_STATUS = 'awaiting_clinical_review';

const TIME_OPTIONS = [
  {
    id: 'under_24h',
    label: { en: 'Less than 24 hours', am: 'ከ24 ሰዓት በታች' },
    framing: {
      en: 'You can seek care now. A clinician can explain what each option involves and help you decide what you want.',
      am: 'አሁን ጤና አገልግሎት መፈለግ ይችላሉ። የጤና ባለሙያ እያንዳንዱ አማራጭ ምን እንደሚያካትት አብራርቶ ምን እንደሚፈልጉ እንዲወስኑ ይረዳዎታል።',
    },
  },
  {
    id: '24_48h',
    label: { en: '24–48 hours', am: 'ከ24–48 ሰዓት' },
    framing: {
      en: 'You can still seek care. A clinician can talk you through the medical and support options available to you.',
      am: 'አሁንም ጤና አገልግሎት መፈለግ ይችላሉ። የጤና ባለሙያ ስላሉዎት የህክምናና የድጋፍ አማራጮች ሊያስረዳዎት ይችላል።',
    },
  },
  {
    id: '48_72h',
    label: { en: '48–72 hours', am: 'ከ48–72 ሰዓት' },
    framing: {
      en: 'You can still seek care. Ask a clinician what is available to you now; you do not have to decide anything in advance.',
      am: 'አሁንም ጤና አገልግሎት መፈለግ ይችላሉ። አሁን ምን እንደሚገኝ የጤና ባለሙያን ይጠይቁ፤ አስቀድመው ምንም መወሰን አያስፈልግም።',
    },
  },
  {
    id: 'over_72h',
    label: { en: 'More than 72 hours', am: 'ከ72 ሰዓት በላይ' },
    framing: {
      en: 'Seeking medical care and support is still important. Care, an examination and emotional support can still be arranged now.',
      am: 'የህክምና እና የድጋፍ አገልግሎት መፈለግ አሁንም አስፈላጊ ነው። ህክምና፣ ምርመራ እና የስሜት ድጋፍ አሁንም ማግኘት ይቻላል።',
    },
  },
  {
    id: 'unsure',
    label: { en: 'I am not sure', am: 'እርግጠኛ አልሆንኩም' },
    framing: {
      en: 'You do not need an exact time to ask for support. A clinician or support worker can still help.',
      am: 'ድጋፍ ለመጠየቅ ትክክለኛ ጊዜ ማወቅ አያስፈልግም። የጤና ባለሙያ ወይም የድጋፍ ሰራተኛ አሁንም ሊረዳዎት ይችላል።',
    },
  },
];

const SECTIONS = [
  {
    id: 'urgent_medical',
    title: { en: 'Urgent medical assessment', am: 'አስቸኳይ የህክምና ምርመራ' },
    summary: {
      en: 'A medical assessment can look at any injuries or pain and check your general health after what happened.',
      am: 'የህክምና ምርመራ ከተከሰተው ነገር በኋላ ጉዳቶችን ወይም ህመምን ለመመልከት እና አጠቃላይ ጤናዎን ለመመርመር ይረዳል።',
    },
    points: {
      en: [
        'You can go to a hospital, health centre or clinic. Tell the staff what you feel able to share.',
        'You choose what parts of an examination you agree to. You can ask for a chaperone or to stop at any time.',
        'If you are injured or in pain, ask for that to be looked at first.',
      ],
      am: [
        'ወደ ሆስፒታል፣ ጤና ጣቢያ ወይም ክሊኒክ መሄድ ይችላሉ። ማጋራት የሚችሉትን ለሰራተኞቹ ይንገሩ።',
        'የምርመራውን የትኛውን ክፍል እንደሚስማሙ እርስዎ ይወስናሉ። አጃቢ እንዲኖር መጠየቅ ወይም በማንኛውም ጊዜ ማቆም ይችላሉ።',
        'ከተጎዱ ወይም ህመም ካለብዎት መጀመሪያ እንዲታይ ይጠይቁ።',
      ],
    },
  },
  {
    id: 'hiv_pep',
    title: {
      en: 'HIV post-exposure prophylaxis (PEP)',
      am: 'ከተጋላጭነት በኋላ የሚወሰድ የኤችአይቪ መድሃኒት (PEP)',
    },
    summary: {
      en: 'PEP is a medicine a clinician may discuss after a possible exposure to HIV. Only a qualified health worker can assess whether it is appropriate for you.',
      am: 'PEP ከኤችአይቪ ተጋላጭነት በኋላ የጤና ባለሙያ ሊያስብበት የሚችል መድሃኒት ነው። ለእርስዎ ተስማሚ መሆኑን ብቁ የጤና ሰራተኛ ብቻ መመርመር ይችላል።',
    },
    points: {
      en: [
        'Ask a health worker at a hospital or health centre about HIV prevention options, including whether PEP is relevant for you.',
        'This guide does not give timing rules, doses or instructions. Follow only the advice of the health worker treating you.',
        'Do not start, stop or change any medicine based on this page.',
      ],
      am: [
        'በሆስፒታል ወይም በጤና ጣቢያ የኤችአይቪ መከላከያ አማራጮችን፣ PEP ለእርስዎ ጠቃሚ ስለመሆኑም የጤና ሰራተኛውን ይጠይቁ።',
        'ይህ መመሪያ የጊዜ ገደብ፣ የመድሃኒት መጠን ወይም አጠቃቀም መመሪያ አይሰጥም። እርስዎን የሚያክሙትን የጤና ሰራተኛ ምክር ብቻ ይከተሉ።',
        'በዚህ ገጽ ላይ ተመስርተው ማንኛውንም መድሃኒት አይጀምሩ፣ አያቁሙ ወይም አይቀይሩ።',
      ],
    },
  },
  {
    id: 'emergency_contraception',
    title: { en: 'Emergency contraception', am: 'አስቸኳይ የእርግዝና መከላከያ' },
    summary: {
      en: 'A clinician or pharmacist can discuss emergency contraception and whether an option is suitable for you.',
      am: 'የጤና ባለሙያ ወይም ፋርማሲስት ስለ አስቸኳይ የእርግዝና መከላከያ እና ለእርስዎ ተስማሚ ስለመሆኑ ሊያስረዳዎት ይችላል።',
    },
    points: {
      en: [
        'You can ask at a health facility or a pharmacy. You do not have to explain everything to ask the question.',
        'This guide does not provide timing rules, doses or product instructions. Ask the health worker or pharmacist what applies to you.',
        'Pregnancy testing and counselling can also be discussed if you want them.',
      ],
      am: [
        'በጤና ተቋም ወይም በፋርማሲ መጠየቅ ይችላሉ። ጥያቄውን ለመጠየቅ ሁሉንም ነገር ማብራራት አያስፈልግም።',
        'ይህ መመሪያ የጊዜ ገደብ፣ የመድሃኒት መጠን ወይም የምርት አጠቃቀም መመሪያ አይሰጥም። ለእርስዎ የሚመለከተውን የጤና ሰራተኛውን ወይም ፋርማሲስቱን ይጠይቁ።',
        'ከፈለጉ ስለ እርግዝና ምርመራ እና ምክር ማውራትም ይችላሉ።',
      ],
    },
  },
  {
    id: 'examination_evidence',
    title: {
      en: 'Medical examination and possible evidence collection',
      am: 'የህክምና ምርመራ እና ማስረጃ ማሰባሰብ',
    },
    summary: {
      en: 'A medical examination can be offered. Evidence collection is optional and can be discussed with a trained health worker at any time you seek care.',
      am: 'የህክምና ምርመራ ሊቀርብ ይችላል። ማስረጃ ማሰባሰብ በምርጫዎ ላይ የተመሰረተ ሲሆን ጤና አገልግሎት በሚፈልጉበት ጊዜ ከሰለጠነ የጤና ሰራተኛ ጋር መወያየት ይችላሉ።',
    },
    points: {
      en: [
        'You can ask what an examination involves before you agree to any step, and you can decline any part of it.',
        'If you are considering evidence collection, ask a health worker or a survivor-support service what can be done in your situation. It is not too late to ask.',
        'If you want to keep clothing or other items, ask the health worker how to handle them before washing or changing.',
        'This guide does not state a cut-off after which examination or evidence collection is impossible. Ask a professional about your own situation.',
      ],
      am: [
        'ለማንኛውም ደረጃ ከመስማማትዎ በፊት ምርመራው ምን እንደሚያካትት መጠየቅ ይችላሉ፤ የትኛውንም ክፍል መከልከል ይችላሉ።',
        'ማስረጃ ማሰባሰብን እያሰቡ ከሆነ በሁኔታዎ ውስጥ ምን ሊደረግ እንደሚችል የጤና ሰራተኛውን ወይም የተጎጂዎች ድጋፍ አገልግሎትን ይጠይቁ። ለመጠየቅ አልተዘገየም።',
        'ልብስ ወይም ሌላ ነገር ማስቀመጥ ከፈለጉ ከመታጠብ ወይም ከመቀየር በፊት እንዴት እንደሚያዙት የጤና ሰራተኛውን ይጠይቁ።',
        'ይህ መመሪያ ከየትኛውም ጊዜ በኋላ ምርመራ ወይም ማስረጃ ማሰባሰብ የማይቻልበትን ገደብ አይገልጽም። ስለ ሁኔታዎ ባለሙያ ይጠይቁ።',
      ],
    },
  },
  {
    id: 'psychological_support',
    title: { en: 'Psychological support', am: 'የስነ-ልቦና ድጋፍ' },
    summary: {
      en: 'Emotional and psychological support is available, and you can ask for it whether or not you report to the police or continue with medical care.',
      am: 'የስሜት እና የስነ-ልቦና ድጋፍ ይገኛል፤ ለፖሊስ ቢያሳውቁም ባያሳውቁም ወይም የህክምና ክትትል ቢቀጥሉም ባይቀጥሉም መጠየቅ ይችላሉ።',
    },
    points: {
      en: [
        'You can ask a health worker for a referral to counselling or a survivor-support service.',
        'You can bring a trusted person with you if it helps, where the service allows it.',
        'You do not have to talk about details you do not want to share in order to receive support.',
        'If you feel unsafe or in crisis, tell a health worker or someone you trust and ask for immediate help.',
      ],
      am: [
        'የጤና ሰራተኛውን ወደ ምክር አገልግሎት ወይም የተጎጂዎች ድጋፍ አገልግሎት እንዲያስተላልፍልዎት መጠየቅ ይችላሉ።',
        'እንዲረዳዎት ከሆነ የሚያምኑትን ሰው አብሮ ማምጣት ይችላሉ፣ አገልግሎቱ በሚፈቅድበት ሁኔታ።',
        'ድጋፍ ለማግኘት ማጋራት የማይፈልጉትን ዝርዝር መናገር አያስፈልግም።',
        'ደህንነትዎ ካልተረጋጋ ወይም በአደጋ ላይ ከሆኑ ለጤና ሰራተኛው ወይም ለሚያምኑት ሰው ይንገሩ እና ፈጣን እርዳታ ይጠይቁ።',
      ],
    },
  },
  {
    id: 'legal_support',
    title: { en: 'Legal and survivor-support services', am: 'የህግ እና የተጎጂዎች ድጋፍ አገልግሎቶች' },
    summary: {
      en: 'Legal advice and survivor-support services can explain your options. Reporting is your choice, and support does not depend on reporting.',
      am: 'የህግ ምክር እና የተጎጂዎች ድጋፍ አገልግሎቶች አማራጮችዎን ሊያስረዱዎት ይችላሉ። ማሳወቅ የእርስዎ ምርጫ ነው፤ ድጋፍ በማሳወቅ ላይ ጥገኛ አይደለም።',
    },
    points: {
      en: [
        'A legal aid or survivor-support service can explain what reporting would involve before you decide.',
        'You can ask about confidentiality, what information would be recorded, and who would see it.',
        'If you want to report, a support worker can often accompany you or help you prepare.',
        'Only verified organisations appear in the support directory below. No listing is added before its details are confirmed directly with the organisation.',
      ],
      am: [
        'የህግ ድጋፍ ወይም የተጎጂዎች ድጋፍ አገልግሎት ከመወሰንዎ በፊት ማሳወቅ ምን እንደሚያካትት ሊያስረዳዎት ይችላል።',
        'ስለ ምስጢራዊነት፣ ምን መረጃ እንደሚመዘገብ እና ማን እንደሚያየው መጠየቅ ይችላሉ።',
        'ማሳወቅ ከፈለጉ የድጋፍ ሰራተኛ አብሮዎ ሊሄድ ወይም እንዲዘጋጁ ሊረዳዎት ይችላል።',
        'ከታች ባለው የድጋፍ ማውጫ ውስጥ የተረጋገጡ ድርጅቶች ብቻ ይታያሉ። ዝርዝሩ ከድርጅቱ ጋር በቀጥታ ከመረጋገጡ በፊት አይጨመርም።',
      ],
    },
  },
];

export const FIRST_HOURS_GUIDE = {
  version: '0.1.0-draft',
  reviewStatus: REVIEW_STATUS,
  reviewNote: {
    en: 'Draft for review: this medical content has not yet been reviewed by Ethiopian clinicians and GBV specialists. It deliberately avoids deadlines, doses and treatment instructions until they approve the wording.',
    am: 'ለግምገማ የቀረበ ረቂቅ፦ ይህ የህክምና መረጃ እስካሁን በኢትዮጵያ የጤና ባለሙያዎች እና በጾታዊ ጥቃት ድጋፍ ባለሙያዎች አልተገመገመምም። ቃላቱ እስኪፈቀዱ ድረስ የጊዜ ገደቦችን፣ የመድሃኒት መጠንን እና የህክምና መመሪያዎችን ሆን ብሎ አላካተተም።',
  },
  disclaimer: {
    en: 'This guide helps you understand what support may be available. It is not a diagnosis, prescription or medical instruction, and it does not replace care from a qualified health worker.',
    am: 'ይህ መመሪያ ምን ዓይነት ድጋፍ እንደሚገኝ ለመረዳት ይረዳል። ምርመራ፣ የመድሃኒት ማዘዣ ወይም የህክምና መመሪያ አይደለም፤ ብቁ የጤና ሰራተኛ እርዳታንም አይተካም።',
  },
  afterSeventyTwoHours: {
    en: 'If more than 72 hours have passed, you can still seek medical care, an examination and psychological or legal support. Care is not limited to the first hours, and asking for help now is worthwhile.',
    am: 'ከ72 ሰዓት በላይ ካለፈ አሁንም የህክምና አገልግሎት፣ ምርመራ እና የስነ-ልቦና ወይም የህግ ድጋፍ መፈለግ ይችላሉ። እርዳታ በመጀመሪያዎቹ ሰዓቶች ብቻ አይወሰንም፤ አሁን መጠየቅም ጠቃሚ ነው።',
  },
  privacy: {
    en: 'You can read this guide without an account and without submitting a report. The time option you choose stays in this browser tab and is never sent to the server. The guide does not ask for or store medical information.',
    am: 'ይህን መመሪያ መለያ ሳይኖርዎት እና ሪፖርት ሳያስገቡ ማንበብ ይችላሉ። የመረጡት የጊዜ አማራጭ በዚህ የአሳሽ ትር ውስጥ ብቻ ይቆያል፤ ወደ ሰርቨር አይላክም። መመሪያው የህክምና መረጃ አይጠይቅም፣ አያከማችም።',
  },
  directoryNote: {
    en: 'Only organisations whose name, services and contact details have been confirmed directly with them appear here. An empty directory means no listing has been verified yet — it does not mean no services exist.',
    am: 'ስም፣ አገልግሎት እና የመገኛ መረጃቸው በቀጥታ የተረጋገጠ ድርጅቶች ብቻ እዚህ ይታያሉ። ማውጫው ባዶ መሆኑ እስካሁን የተረጋገጠ ዝርዝር አለመኖሩን ያሳያል፤ አገልግሎቶች አለማመሆናቸውን አያሳይም።',
  },
  timeOptions: TIME_OPTIONS,
  sections: SECTIONS.map((section) => ({ ...section, reviewStatus: REVIEW_STATUS })),
};

export const DIRECTORY_SERVICE_TYPES = Object.freeze([
  'medical',
  'psychological',
  'legal',
  'shelter',
  'hotline',
  'other',
]);

export const DIRECTORY_SERVICE_LABELS = Object.freeze({
  medical: { en: 'Medical care', am: 'የህክምና አገልግሎት' },
  psychological: { en: 'Psychological support', am: 'የስነ-ልቦና ድጋፍ' },
  legal: { en: 'Legal support', am: 'የህግ ድጋፍ' },
  shelter: { en: 'Shelter', am: 'መጠለያ' },
  hotline: { en: 'Telephone support', am: 'የስልክ ድጋፍ' },
  other: { en: 'Other support', am: 'ሌላ ድጋፍ' },
});
