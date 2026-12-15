/**
 * Local Bilingual General Wellness & Medication Safety Health Tips.
 * Strictly general educational wellness information — not medical diagnosis or treatment advice.
 */

export const HEALTH_TIP_CATEGORIES = ['all', 'medication', 'nutrition', 'lifestyle'];

export const HEALTH_TIPS = [
  {
    id: 'tip_hydration',
    category: 'nutrition',
    icon: 'water-outline',
    secondaryIcon: 'sunny-outline',
    accentKey: 'statusPending',
    en: {
      title: 'Stay Hydrated',
      categoryLabel: 'Nutrition & Water',
      summary:
        'Drinking enough water throughout the day supports digestion, kidney function, and overall energy. Your daily hydration needs vary with climate and activity.',
      takeaways: [
        'Keep a reusable water bottle nearby as a visual reminder.',
        'Take tablets or capsules with a full glass of water unless instructed otherwise.',
        'Spread water intake evenly from morning through evening.',
      ],
    },
    ar: {
      title: 'حافظ على ترطيب جسمك',
      categoryLabel: 'التغذية والماء',
      summary:
        'يساعد شرب كميات كافية من الماء طوال اليوم على دعم الهضم ووظائف الكلى والنشاط العام. وتختلف احتياجاتك اليومية حسب الطقس والنشاط.',
      takeaways: [
        'احتفظ بزجاجة ماء قريبة منك لتذكيرك بالشرب بانتظام.',
        'تناول الأقراص أو الكبسولات مع كوب كامل من الماء ما لم يُنصح بخلاف ذلك.',
        'وزّع شرب الماء على مدار اليوم من الصباح حتى المساء.',
      ],
    },
  },
  {
    id: 'tip_adherence',
    category: 'medication',
    icon: 'alarm-outline',
    secondaryIcon: 'checkmark-circle-outline',
    accentKey: 'secondary',
    en: {
      title: 'Follow Prescribed Schedules',
      categoryLabel: 'Medication Safety',
      summary:
        'Taking medications at consistent times helps maintain steady support in your body and builds a reliable daily routine.',
      takeaways: [
        'Follow the exact timing and dosage written on your prescription.',
        'Check whether each medicine should be taken before, with, or after food.',
        'Never double a dose after a missed reminder without consulting a pharmacist or doctor.',
      ],
    },
    ar: {
      title: 'التزم بمواعيد الوصفة الطبية',
      categoryLabel: 'سلامة الدواء',
      summary:
        'يساعد تناول الأدوية في أوقات منتظمة على تحقيق أقصى استفادة علاجية وبناء روتين يومي موثوق.',
      takeaways: [
        'اتّبع التوقيت والجرعة المحددين في وصفتك الطبية بدقة.',
        'تحقق مما إذا كان يجب تناول الدواء قبل الأكل أو معه أو بعده.',
        'لا تضاعف الجرعة لتعويض جرعة فائتة دون استشارة الطبيب أو الصيدلي.',
      ],
    },
  },
  {
    id: 'tip_sleep',
    category: 'lifestyle',
    icon: 'moon-outline',
    secondaryIcon: 'bed-outline',
    accentKey: 'primary',
    en: {
      title: 'Get Enough Restful Sleep',
      categoryLabel: 'Sleep & Habits',
      summary:
        'Consistent sleep schedules help your body recover, support immune balance, and make it easier to remember morning and bedtime routines.',
      takeaways: [
        'Aim for a steady bedtime and wake-up time every day.',
        'Dim bright screens 30 to 45 minutes before going to sleep.',
        'Keep your bedroom cool, quiet, and comfortable.',
      ],
    },
    ar: {
      title: 'احصل على قسط كافٍ من النوم',
      categoryLabel: 'النوم والعادات',
      summary:
        'يساعد النوم المنتظم الجسم على التعافي ويدعم توازن المناعة ويسهّل الالتزام بروتين الصباح والمساء.',
      takeaways: [
        'حافظ على وقت ثابت للنوم والاستيقاظ يومياً.',
        'خفف إضاءة الشاشات قبل النوم بنحو 30 إلى 45 دقيقة.',
        'اجعل غرفة نومك هادئة ومريحة وذات تهوية مناسبة.',
      ],
    },
  },
  {
    id: 'tip_nutrition',
    category: 'nutrition',
    icon: 'nutrition-outline',
    secondaryIcon: 'leaf-outline',
    accentKey: 'statusTaken',
    en: {
      title: 'Eat Balanced Meals',
      categoryLabel: 'Nutrition & Water',
      summary:
        'Balanced meals rich in vegetables, fruits, whole grains, and lean proteins nourish your body and can help reduce stomach irritation from certain medicines.',
      takeaways: [
        'Include colorful vegetables and fiber-rich foods in your daily meals.',
        'Avoid skipping meals when taking "after food" medications.',
        'Limit overly sugary snacks and heavily processed foods.',
      ],
    },
    ar: {
      title: 'تناول وجبات غذائية متوازنة',
      categoryLabel: 'التغذية والماء',
      summary:
        'تمدّ الوجبات المتوازنة الغنية بالخضراوات والفواكه والحبوب الكاملة والبروتينات جسمك بالعناصر اللازمة وتقلل تهيج المعدة مع بعض الأدوية.',
      takeaways: [
        'احرص على إدخال الخضراوات والألياف في وجباتك اليومية.',
        'تجنب تخطي الوجبات عند تناول الأدوية الموصوفة بعد الأكل.',
        'قلّل من السكريات الزائدة والأطعمة المصنعة.',
      ],
    },
  },
  {
    id: 'tip_no_self_med',
    category: 'medication',
    icon: 'shield-checkmark-outline',
    secondaryIcon: 'medkit-outline',
    accentKey: 'statusMissed',
    en: {
      title: 'Avoid Self-Medication',
      categoryLabel: 'Medication Safety',
      summary:
        'Taking leftover prescriptions or unverified supplements without professional guidance can cause unwanted side effects or medicine interactions.',
      takeaways: [
        'Consult a licensed doctor or pharmacist before starting any new medication.',
        'Never share prescription medicines with family members or friends.',
        'Keep an updated list of your current medicines to share at appointments.',
      ],
    },
    ar: {
      title: 'تجنب التداوي الذاتي',
      categoryLabel: 'سلامة الدواء',
      summary:
        'قد يؤدي استخدام بقايا وصفات قديمة أو مكملات دون استشارة مختص إلى آثار جانبية غير مرغوبة أو تداخلات دوائية.',
      takeaways: [
        'استشر الطبيب أو الصيدلي دائماً قبل بدء أي دواء جديد.',
        'لا تشارك الأدوية الموصوفة طبياً مع الآخرين أبداً.',
        'احتفظ بقائمة محدثة لأدويتك الحالية لمراجعتها عند زيارة الطبيب.',
      ],
    },
  },
  {
    id: 'tip_exercise',
    category: 'lifestyle',
    icon: 'walk-outline',
    secondaryIcon: 'fitness-outline',
    accentKey: 'secondary',
    en: {
      title: 'Move Your Body Regularly',
      categoryLabel: 'Sleep & Habits',
      summary:
        'Moderate daily movement — such as brisk walking or light stretching — supports circulation, mood, and joint flexibility.',
      takeaways: [
        'Start with short 15–20 minute walks and build up comfortably.',
        'Take brief stretch breaks if you sit for long periods.',
        'Listen to your body and check with your doctor before intense routines.',
      ],
    },
    ar: {
      title: 'مارس النشاط البدني بانتظام',
      categoryLabel: 'النوم والعادات',
      summary:
        'تدعم الحركة اليومية المعتدلة مثل المشي السريع أو التمدد الخفيف الدورة الدموية والمزاج ومرونة المفاصل.',
      takeaways: [
        'ابدأ بالمشي لمدة 15 إلى 20 دقيقة يومياً وزد المدة تدريجياً.',
        'خذ فترات استراحة قصيرة للتمدد إذا كنت تجلس لفترات طويلة.',
        'استمع لجسمك واستشر طبيبك قبل التمارين الشاقة.',
      ],
    },
  },
  {
    id: 'tip_habits',
    category: 'lifestyle',
    icon: 'calendar-outline',
    secondaryIcon: 'sparkles-outline',
    accentKey: 'statusWarning',
    en: {
      title: 'Build Healthy Daily Habits',
      categoryLabel: 'Sleep & Habits',
      summary:
        'Linking medication times to consistent daily anchors — like breakfast or brushing your teeth — makes healthy routines effortless.',
      takeaways: [
        'Pair morning doses with a fixed daily habit such as breakfast.',
        'Wash your hands thoroughly before handling tablets or eye drops.',
        'Review your schedule every evening for the next day.',
      ],
    },
    ar: {
      title: 'كوّن عادات يومية صحية',
      categoryLabel: 'النوم والعادات',
      summary:
        'يساعد ربط مواعيد الدواء بعادات يومية ثابتة مثل الإفطار أو تنظيف الأسنان على جعل الالتزام سهلاً وتلقائياً.',
      takeaways: [
        'اربط الجرعة الصباحية بعادة يومية ثابتة كوجبة الإفطار.',
        'اغسل يديك جيداً قبل لمس الأقراص أو قطرات العين.',
        'راجع جدولك كل مساء للاستعداد لليوم التالي.',
      ],
    },
  },
  {
    id: 'tip_storage',
    category: 'medication',
    icon: 'cube-outline',
    secondaryIcon: 'thermometer-outline',
    accentKey: 'statusPending',
    en: {
      title: 'Store Medicines Safely',
      categoryLabel: 'Medication Safety',
      summary:
        'Heat, humidity, and direct sunlight can reduce the effectiveness of many medicines. Proper storage protects both safety and potency.',
      takeaways: [
        'Store medicines in a cool, dry place away from bathroom steam.',
        'Keep all medications tightly closed and out of reach of children.',
        'Check expiration dates periodically and dispose of expired items safely.',
      ],
    },
    ar: {
      title: 'احفظ الأدوية بطريقة آمنة',
      categoryLabel: 'سلامة الدواء',
      summary:
        'يمكن أن تقلل الحرارة والرطوبة وأشعة الشمس المباشرة من فعالية العديد من الأدوية. التخزين السليم يحافظ على جودتها وأمانها.',
      takeaways: [
        'احفظ الأدوية في مكان بارد وجاف بعيداً عن رطوبة الحمام.',
        'أبقِ العبوات مغلقة بإحكام وبعيداً عن متناول الأطفال.',
        'افحص تواريخ الصلاحية دورياً وتخلص من الأدوية المنتهية بأمان.',
      ],
    },
  },
];

/**
 * Returns local 1-based day of the year (1..366).
 */
export function getDayOfYear(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const current = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = current.getTime() - start.getTime();
  return Math.floor(diff / 86400000);
}

/**
 * Deterministically rotates the Tip of the Day index once per calendar day.
 */
export function getTipOfTheDayIndex(date = new Date()) {
  if (HEALTH_TIPS.length === 0) return 0;
  return getDayOfYear(date) % HEALTH_TIPS.length;
}

/**
 * Returns the featured Tip of the Day object for the given date.
 */
export function getTipOfTheDay(date = new Date()) {
  return HEALTH_TIPS[getTipOfTheDayIndex(date)] || HEALTH_TIPS[0];
}

/**
 * Medication Safety Do's & Don'ts Quick Guide (non-repetitive practical rules).
 */
export const MEDICATION_DOS_AND_DONTS = [
  {
    id: 'safety_missed_dose',
    icon: 'time-outline',
    en: {
      title: 'If You Miss a Dose',
      doText: 'Check your prescription leaflet or ask a pharmacist when to take the next dose.',
      dontText: 'Never double your next dose to "catch up" without medical advice.',
    },
    ar: {
      title: 'عند نسيان جرعة',
      doText: 'راجع النشرة الدوائية أو اسأل الصيدلي عن موعد الجرعة التالية الصحيح.',
      dontText: 'لا تضاعف الجرعة التالية لتعويض الجرعة الفائتة دون استشارة طبية.',
    },
  },
  {
    id: 'safety_drinks',
    icon: 'water-outline',
    en: {
      title: 'Drinks & Tablets',
      doText: 'Swallow oral tablets with a full glass of plain room-temperature water.',
      dontText: 'Avoid taking pills with grapefruit juice, very hot drinks, or energy drinks.',
    },
    ar: {
      title: 'المشروبات والأقراص',
      doText: 'اشرب كوباً كاملاً من الماء العادي عند تناول الأقراص أو الكبسولات.',
      dontText: 'تجنب بلع الأدوية مع عصير الجريب فروت أو المشروبات الساخنة جداً أو مشروبات الطاقة.',
    },
  },
  {
    id: 'safety_splitting',
    icon: 'medkit-outline',
    en: {
      title: 'Capsules & Coated Pills',
      doText: 'Ask your pharmacist if a liquid option exists when swallowing is difficult.',
      dontText: 'Never crush, chew, or open extended-release or enteric-coated capsules.',
    },
    ar: {
      title: 'الكبسولات والأقراص المغلفة',
      doText: 'اسأل الصيدلي عن بدائل سائلة أو سهلة البلع إذا كنت تواجه صعوبة في البلع.',
      dontText: 'لا تسحق أو تمضغ أو تفتح الكبسولات ممتدة المفعول أو المغلفة معوياً.',
    },
  },
  {
    id: 'safety_full_course',
    icon: 'calendar-outline',
    en: {
      title: 'Full Treatment Course',
      doText: 'Complete the full prescribed duration, especially for antibiotics.',
      dontText: 'Do not stop prescribed medicine early just because symptoms feel better.',
    },
    ar: {
      title: 'إكمال مدة العلاج',
      doText: 'أكمل المدة الموصوفة بالكامل، وخاصة في علاجات المضادات الحيوية.',
      dontText: 'لا توقف الدواء الموصوف مبكراً لمجرد تحسّن الأعراض قبل انتهاء المدة.',
    },
  },
];
