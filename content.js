/* لسان — منهج الإنجليزية للمتحدثين بالعربية. محتوى تعليمي أصلي بالكامل. */
(function (global) {
  'use strict';
  function W(en, ar) { return { en: en, ar: ar }; }
  function words(str) {
    return str.split(',').map(function (c) { var p = c.split('|'); return W(p[0].trim(), p[1].trim()); });
  }
  function sentences(str) {
    return str.split('||').map(function (c) {
      var p = c.split('|');
      return { en: p[0].trim(), ar: p[1].trim(), gap: (p[2] || '').trim() };
    });
  }
  function lesson(id, title, icon, w, s) {
    return { id: id, title: title, icon: icon, words: words(w), sentences: sentences(s) };
  }

  var UNITS = [
    { id: 'u1', title: 'الأساسيات', subtitle: 'أول كلام وأول تحية', icon: '👋', color: '#2fb26b', lessons: [
      lesson('u1l1', 'التحيات', '🙋',
        'hello|أهلاً, good morning|صباح الخير, good evening|مساء الخير, goodbye|مع السلامة, please|لو سمحت, thank you|شكراً, sorry|آسف, yes|أيوه, no|لأ',
        'Hello, how are you?|أهلاً، إزيك؟|Hello||Good morning, teacher.|صباح الخير يا أستاذ.|morning||Thank you very much.|شكراً جزيلاً.|Thank||Goodbye, see you tomorrow.|مع السلامة، أشوفك بكرة.|Goodbye'),
      lesson('u1l2', 'أعرّف نفسي', '🧑‍🎓',
        'my name is|اسمي, I am|أنا, what is your name|اسمك إيه, nice to meet you|تشرفنا, how are you|إزيك, I am fine|أنا كويس, and you|وإنت, welcome|أهلاً وسهلاً',
        'My name is Amer.|اسمي عامر.|name||I am a student.|أنا طالب.|student||What is your name?|اسمك إيه؟|your||Nice to meet you.|تشرفنا بيك.|meet'),
      lesson('u1l3', 'لما مش فاهم', '🤔',
        'I do not understand|أنا مش فاهم, repeat|يعيد, slowly|بالراحة, what does it mean|معناها إيه, I speak Arabic|أنا بتكلم عربي, a little|شوية, excuse me|لو سمحت, no problem|مفيش مشكلة',
        'I do not understand this word.|أنا مش فاهم الكلمة دي.|understand||Can you repeat, please?|ممكن تعيد لو سمحت؟|repeat||I speak Arabic a little.|أنا بتكلم عربي شوية.|speak')
    ]},
    { id: 'u2', title: 'الأرقام والألوان', subtitle: 'عدّ وألوان', icon: '🔢', color: '#3b8fe0', lessons: [
      lesson('u2l1', 'من واحد لعشرة', '1️⃣',
        'one|واحد, two|اتنين, three|تلاتة, four|أربعة, five|خمسة, six|ستة, seven|سبعة, eight|تمانية, nine|تسعة, ten|عشرة',
        'I have two brothers.|عندي أخين.|two||There are five books.|في خمسة كتب.|five||One, two, three.|واحد، اتنين، تلاتة.|three'),
      lesson('u2l2', 'الألوان', '🎨',
        'red|أحمر, blue|أزرق, green|أخضر, yellow|أصفر, black|أسود, white|أبيض, colour|لون, light|فاتح',
        'The sky is blue.|السما زرقا.|blue||My pen is red.|القلم بتاعي أحمر.|red||I like the green colour.|أنا بحب اللون الأخضر.|green'),
      lesson('u2l3', 'أرقام في الكلام', '🔟',
        'how much|بكام, how many|كام, first|أول, second|تاني, half|نص, number|رقم, count|يعد, zero|صفر',
        'How much is this?|ده بكام؟|much||This is the first lesson.|ده أول درس.|first||Count from one to ten.|عد من واحد لعشرة.|Count')
    ]},
    { id: 'u3', title: 'العيلة والبيت', subtitle: 'الناس اللي حواليك', icon: '🏠', color: '#a259e6', lessons: [
      lesson('u3l1', 'عيلتي', '👨‍👩‍👧',
        'mother|أم, father|أب, brother|أخ, sister|أخت, family|عيلة, son|ابن, daughter|بنت, grandfather|جد',
        'My mother is a teacher.|أمي مدرسة.|mother||I have one sister.|عندي أخت واحدة.|sister||My family is big.|عيلتي كبيرة.|family'),
      lesson('u3l2', 'جوه البيت', '🛋️',
        'house|بيت, room|أوضة, door|باب, window|شباك, kitchen|مطبخ, table|طرابيزة, chair|كرسي, bed|سرير',
        'The door is open.|الباب مفتوح.|door||My room is small.|أوضتي صغيرة.|room||Sit on the chair.|اقعد على الكرسي.|chair'),
      lesson('u3l3', 'فين الحاجة؟', '🔑',
        'living room|الصالة, bathroom|الحمام, upstairs|فوق, downstairs|تحت, garden|جنينة, key|مفتاح, wall|حيطة, floor|أرضية',
        'The key is on the table.|المفتاح على الطرابيزة.|key||The bathroom is upstairs.|الحمام فوق.|upstairs||We sit in the living room.|إحنا بنقعد في الصالة.|living room')
    ]}
  ];

  UNITS.push(
    { id: 'u4', title: 'الأكل والشرب', subtitle: 'في البيت والمطعم', icon: '🍎', color: '#e0562f', lessons: [
      lesson('u4l1', 'أكل وشرب', '🥛',
        'water|مية, bread|عيش, milk|لبن, tea|شاي, coffee|قهوة, rice|رز, chicken|فراخ, apple|تفاحة',
        'I drink water every morning.|بشرب مية كل صباح.|water||The bread is fresh.|العيش طازة.|bread||She likes tea with milk.|هي بتحب الشاي باللبن.|tea'),
      lesson('u4l2', 'في المطعم', '🍽️',
        'hungry|جعان, thirsty|عطشان, delicious|لذيذ, breakfast|فطار, lunch|غدا, dinner|عشا, plate|طبق, glass|كوباية',
        'I am hungry now.|أنا جعان دلوقتي.|hungry||This food is delicious.|الأكل ده لذيذ.|delicious||A glass of water, please.|كوباية مية لو سمحت.|glass'),
      lesson('u4l3', 'أطلب وأرفض', '🙅',
        'I want|أنا عايز, I do not want|مش عايز, can I have|ممكن آخد, the bill|الحساب, more|أكتر, full|شبعان, empty|فاضي, without|من غير',
        'I want a cup of tea.|أنا عايز كوباية شاي.|want||Can I have the bill, please?|ممكن الحساب لو سمحت؟|bill||I do not want sugar.|مش عايز سكر.|not')
    ]},
    { id: 'u5', title: 'المدرسة والدراسة', subtitle: 'كلام الحصة والمذاكرة', icon: '📚', color: '#0f9d9d', lessons: [
      lesson('u5l1', 'أدوات المدرسة', '✏️',
        'book|كتاب, pen|قلم, teacher|مدرس, student|طالب, lesson|درس, exam|امتحان, question|سؤال, answer|إجابة',
        'Open your book, please.|افتح كتابك لو سمحت.|book||The exam is tomorrow.|الامتحان بكرة.|exam||I have a question.|عندي سؤال.|question'),
      lesson('u5l2', 'أفعال المذاكرة', '📝',
        'study|ذاكر, read|يقرا, write|يكتب, listen|يسمع, understand|يفهم, homework|واجب, class|فصل, board|سبورة',
        'I study English every day.|بذاكر إنجليزي كل يوم.|study||Write the answer on the board.|اكتب الإجابة على السبورة.|write||I do my homework at night.|بعمل الواجب بالليل.|homework'),
      lesson('u5l3', 'جوه الحصة', '🏫',
        'easy|سهل, difficult|صعب, I know|أنا عارف, I do not know|مش عارف, good job|شغل عالي, again|تاني, example|مثال, meaning|معنى',
        'The lesson is easy.|الدرس سهل.|easy||I do not know the meaning.|مش عارف المعنى.|know||Give me an example, please.|اديني مثال لو سمحت.|example')
    ]},
    { id: 'u6', title: 'الوقت والأيام', subtitle: 'امتى وإزاي', icon: '⏰', color: '#c99a1e', lessons: [
      lesson('u6l1', 'أيام الأسبوع', '📅',
        'Sunday|الحد, Monday|الاتنين, Tuesday|التلات, Wednesday|الأربع, Thursday|الخميس, Friday|الجمعة, Saturday|السبت, week|أسبوع',
        'Today is Sunday.|النهاردة الحد.|Sunday||Friday is my favourite day.|الجمعة يومي المفضل.|Friday||I study six days a week.|بذاكر ستة أيام في الأسبوع.|week'),
      lesson('u6l2', 'وقت اليوم', '🌤️',
        'today|النهاردة, tomorrow|بكرة, yesterday|إمبارح, morning|الصبح, evening|المسا, night|الليل, hour|ساعة, minute|دقيقة',
        'I will see you tomorrow.|هشوفك بكرة.|tomorrow||The night is quiet.|الليل هادي.|night||Wait one minute, please.|استنى دقيقة لو سمحت.|minute'),
      lesson('u6l3', 'الساعة والمواعيد', '⌚',
        'what time is it|الساعة كام, now|دلوقتي, later|بعدين, early|بدري, late|متأخر, always|دايماً, never|أبداً, sometimes|ساعات',
        'What time is it now?|الساعة كام دلوقتي؟|time||I am late today.|أنا متأخر النهاردة.|late||He is always on time.|هو دايماً في الوقت.|time')
    ]}
  );

  UNITS.push(
    { id: 'u7', title: 'أفعال كل يوم', subtitle: 'اللي بتعمله من الصبح للّيل', icon: '🏃', color: '#d94f7a', lessons: [
      lesson('u7l1', 'أفعال أساسية', '🚶',
        'go|يروح, come|يجي, eat|ياكل, drink|يشرب, sleep|ينام, work|يشتغل, play|يلعب, walk|يمشي',
        'I go to school every day.|بروح المدرسة كل يوم.|go||He drinks coffee at night.|هو بيشرب قهوة بالليل.|drinks||We play after the lesson.|بنلعب بعد الدرس.|play'),
      lesson('u7l2', 'أفعال المحتاج', '🙏',
        'want|عايز, need|محتاج, can|يقدر, help|يساعد, try|يحاول, learn|يتعلم, make|يعمل, give|يدي',
        'I need your help.|أنا محتاج مساعدتك.|need||Can you try again?|تقدر تحاول تاني؟|try||I want to learn English.|عايز أتعلم إنجليزي.|learn'),
      lesson('u7l3', 'النهي والأمر', '✋',
        'do not go|متروحش, come here|تعالى هنا, look|بص, wait|استنى, stop|قف, start|ابدأ, open|افتح, close|اقفل',
        'Do not go now.|متروحش دلوقتي.|not||Come here, please.|تعالى هنا لو سمحت.|Come||Open the window.|افتح الشباك.|Open')
    ]},
    { id: 'u8', title: 'السفر والمواصلات', subtitle: 'من مكان لمكان', icon: '🚌', color: '#4f6bd9', lessons: [
      lesson('u8l1', 'مواصلات', '🚗',
        'car|عربية, bus|أتوبيس, train|قطر, plane|طيارة, ticket|تذكرة, station|محطة, street|شارع, city|مدينة',
        'The train is late.|القطر متأخر.|train||I need a ticket to Cairo.|محتاج تذكرة للقاهرة.|ticket||The bus stops here.|الأتوبيس بيقف هنا.|bus'),
      lesson('u8l2', 'في السفر', '🧳',
        'airport|مطار, passport|جواز سفر, hotel|فندق, luggage|شنطة سفر, arrive|يوصل, leave|يمشي, map|خريطة, road|طريق',
        'Where is the airport?|فين المطار؟|airport||My luggage is heavy.|شنطتي تقيلة.|luggage||We leave early tomorrow.|هنمشي بدري بكرة.|leave'),
      lesson('u8l3', 'تسأل عن الطريق', '🧭',
        'where is|فين, how far|بعيد قد إيه, near|قريب, far|بعيد, right|يمين, left|شمال, straight|على طول, turn|يلف',
        'Where is the station?|فين المحطة؟|Where||Turn right at the street.|خد يمين عند الشارع.|right||It is not far from here.|مش بعيد من هنا.|far')
    ]},
    { id: 'u9', title: 'الصحة والجسم', subtitle: 'لما تحس بتعب', icon: '🩺', color: '#1f9d55', lessons: [
      lesson('u9l1', 'أعضاء الجسم', '🖐️',
        'head|راس, hand|إيد, eye|عين, ear|ودن, heart|قلب, leg|رجل, stomach|معدة, back|ضهر',
        'My head hurts.|راسي بتوجعني.|head||Wash your hands.|اغسل إيديك.|hands||My heart is strong.|قلبي قوي.|heart'),
      lesson('u9l2', 'عند الدكتور', '🏥',
        'doctor|دكتور, medicine|دوا, sick|تعبان, pain|وجع, hospital|مستشفى, healthy|سليم, tired|تعبان من الإرهاق, better|أحسن',
        'I am sick today.|أنا تعبان النهاردة.|sick||Take this medicine.|خد الدوا ده.|medicine||I feel better now.|حاسس إني أحسن دلوقتي.|better')
    ]},
    { id: 'u10', title: 'هندسة ومستقبل', subtitle: 'كلام العلم والشغل', icon: '📐', color: '#8a5cf6', lessons: [
      lesson('u10l1', 'علم وهندسة', '⚙️',
        'engineer|مهندس, computer|كمبيوتر, project|مشروع, idea|فكرة, design|تصميم, build|يبني, machine|ماكينة, power|قوة',
        'I want to be an engineer.|عايز أبقى مهندس.|engineer||This project is mine.|المشروع ده بتاعي.|project||The machine needs power.|الماكينة محتاجة قوة.|power'),
      lesson('u10l2', 'شغل ومستقبل', '🚀',
        'job|شغل, company|شركة, future|مستقبل, dream|حلم, plan|خطة, success|نجاح, team|فريق, work hard|يتعب في شغله',
        'My dream is engineering.|حلمي الهندسة.|dream||I have a plan for the future.|عندي خطة للمستقبل.|plan||We work as a team.|بنشتغل كفريق.|team')
    ]}
  );

  var ALL_LESSONS = [];
  UNITS.forEach(function (u) {
    u.lessons.forEach(function (l, i) {
      l.unitId = u.id; l.unitTitle = u.title; l.color = u.color; l.index = i;
      ALL_LESSONS.push(l);
    });
  });

  global.LISAN_CONTENT = { units: UNITS, lessons: ALL_LESSONS };
})(typeof window !== 'undefined' ? window : globalThis);
