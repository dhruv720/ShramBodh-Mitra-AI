
/* ============================================================
   SHRAMBODH MITRA AI
   MAIN JAVASCRIPT ENGINE
   Version: 1.0
   Developer: Dhruv Yadav

   Features:
   Navigation | Voice | Speech | Search | Tasks
   Calculations | Records | Reminders | AI Commands
============================================================ */

(() => {
"use strict";

/* ============================================================
   01. APP CONFIGURATION
============================================================ */

const SB = {
  version: "1.0",
  name: "ShramBodh Mitra AI",
  language: "hi",
  listening: false,
  speaking: false,
  initialized: false,
  recognition: null,
  searchResults: [],
  lastResponse: ""
};

const el = id => document.getElementById(id);

function getLanguage() {
  try {
    return typeof currentLang !== "undefined"
      ? currentLang
      : SB.language;
  } catch(e) {
    return SB.language;
  }
}

function isEnglish() {
  return getLanguage() === "en";
}

function hindi(hi, en) {
  return isEnglish() ? en : hi;
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[ch]);
}

/* ============================================================
   02. NOTIFICATION / TOAST SYSTEM
============================================================ */

function notify(message, type = "info") {

  let box = el("sb-js-toast");

  if(!box) {
    box = document.createElement("div");
    box.id = "sb-js-toast";

    Object.assign(box.style,{
      position:"fixed",
      left:"50%",
      bottom:"28px",
      transform:"translateX(-50%)",
      zIndex:"100001",
      maxWidth:"90vw",
      padding:"13px 20px",
      borderRadius:"13px",
      color:"#fff",
      background:"#193b60",
      border:"1px solid #48cfe0",
      boxShadow:"0 8px 30px #0007",
      fontSize:"13px",
      lineHeight:"1.6",
      textAlign:"center",
      opacity:"0",
      transition:"opacity .25s",
      pointerEvents:"none"
    });

    document.body.appendChild(box);
  }

  box.textContent = message;

  box.style.background =
    type === "success" ? "#126347" :
    type === "error" ? "#722b42" :
    "#193b60";

  box.style.opacity = "1";

  clearTimeout(box.hideTimer);

  box.hideTimer = setTimeout(() => {
    box.style.opacity = "0";
  },3500);
}

/* ============================================================
   03. LANGUAGE SYNCHRONIZATION
============================================================ */

function syncLanguage(lang) {

  SB.language = lang === "en" ? "en" : "hi";

  if(el("language")) {
    el("language").value = SB.language;
  }

  updateAssistantLanguage();
}

function updateAssistantLanguage() {

  const lang = getLanguage();

  const hi = el("sb-ai-hi");
  const en = el("sb-ai-en");

  if(hi) hi.classList.toggle("active",lang === "hi");
  if(en) en.classList.toggle("active",lang === "en");

  if(el("sb-ai-search-input")) {
    el("sb-ai-search-input").placeholder =
      hindi(
        "वेबसाइट में काम या टूल खोजें...",
        "Search work, tools and features..."
      );
  }

  if(el("sb-ai-input")) {
    el("sb-ai-input").placeholder =
      hindi("अपना सवाल लिखें...","Type your question...");
  }

  const greeting = el("sb-ai-greeting");

  if(greeting) {
    greeting.textContent =
      hindi(
        "नमस्कार! मैं आपकी क्या सहायता कर सकती हूँ?",
        "Hello! How can I assist you?"
      );
  }
}

/* ============================================================
   04. SPEECH OUTPUT ENGINE
   हिंदी और अंग्रेजी में बोलने की सुविधा
============================================================ */

function speakText(message) {

  if(!message) return;

  if(!("speechSynthesis" in window)) {
    notify(
      hindi(
        "इस ब्राउज़र में बोलने की सुविधा नहीं है।",
        "Speech output is unavailable in this browser."
      ),
      "error"
    );
    return;
  }

  try {

    speechSynthesis.cancel();

    const utterance =
      new SpeechSynthesisUtterance(String(message));

    utterance.lang =
      isEnglish() ? "en-IN" : "hi-IN";

    utterance.rate = 0.94;
    utterance.pitch = 1.08;
    utterance.volume = 1;

    const voices = speechSynthesis.getVoices();

    const exact = voices.find(v =>
      v.lang.toLowerCase() === utterance.lang.toLowerCase()
    );

    const fallback = voices.find(v =>
      isEnglish()
        ? v.lang.toLowerCase().startsWith("en")
        : v.lang.toLowerCase().startsWith("hi")
    );

    if(exact || fallback) {
      utterance.voice = exact || fallback;
    }

    utterance.onstart = () => {
      SB.speaking = true;
      setAssistantStatus(
        hindi("🔊 बोल रही हूँ...","🔊 Speaking...")
      );
    };

    utterance.onend = () => {
      SB.speaking = false;
      setAssistantStatus(
        hindi("● तैयार हूँ","● Ready")
      );
    };

    utterance.onerror = () => {
      SB.speaking = false;
      setAssistantStatus(
        hindi("आवाज़ नहीं चल सकी","Speech playback failed")
      );
    };

    speechSynthesis.speak(utterance);

  } catch(error) {
    console.error("Speech error:",error);
  }
}

function stopSpeaking() {

  if("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }

  SB.speaking = false;
}

/* ============================================================
   05. VOICE INPUT ENGINE
   हिंदी / English Voice Recognition
============================================================ */

function startListening(target) {

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if(!SpeechRecognition) {

    const message = hindi(
      "आपका ब्राउज़र वॉइस पहचान को सपोर्ट नहीं करता। कृपया Chrome में प्रयास करें या लिखकर सवाल पूछें।",
      "Your browser does not support speech recognition. Try Chrome or type your question."
    );

    notify(message,"error");
    return;
  }

  if(SB.listening && SB.recognition) {
    try {
      SB.recognition.stop();
    } catch(e) {}
  }

  const recognition = new SpeechRecognition();

  SB.recognition = recognition;
  SB.listening = true;

  recognition.lang =
    isEnglish() ? "en-IN" : "hi-IN";

  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  setAssistantStatus(
    hindi("🎙 आपकी बात सुन रही हूँ...","🎙 Listening...")
  );

  recognition.onresult = event => {

    const transcript =
      event.results[0][0].transcript.trim();

    if(target && el(target)) {
      el(target).value = transcript;

      if(target === "sb-ai-input") {
        sendFloatingAssistant();
      } else {
        sendMainAssistant();
      }
    }

  };

  recognition.onerror = event => {

    SB.listening = false;

    notify(
      hindi(
        "आवाज़ समझ नहीं आई: " + event.error,
        "Voice recognition error: " + event.error
      ),
      "error"
    );
  };

  recognition.onend = () => {
    SB.listening = false;
    SB.recognition = null;

    setAssistantStatus(
      hindi("● तैयार हूँ","● Ready")
    );
  };

  try {
    recognition.start();
  } catch(error) {
    SB.listening = false;
    console.error(error);
  }
}

/* ============================================================
   06. ASSISTANT STATUS
============================================================ */

function setAssistantStatus(message) {

  const status = el("sb-ai-status");

  if(status) {
    status.textContent = message;
  }
}

/* ============================================================
   07. CHAT MESSAGE RENDERING
============================================================ */

function appendFloatingMessage(message,type) {

  const chat = el("sb-ai-chat");
  if(!chat) return null;

  const div = document.createElement("div");

  div.className = "sb-ai-message " + type;
  div.textContent = message;

  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;

  return div;
}

function appendMainMessage(message,type) {

  if(typeof window.addMsg === "function") {
    window.addMsg(message,type);
    return;
  }

  const chat = el("chat");
  if(!chat) return;

  const div = document.createElement("div");

  div.className = "msg " + type;
  div.textContent = message;

  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
}

/* ============================================================
   08. NAVIGATION ENGINE
============================================================ */

function openScreen(screen) {

  const target = el(screen);

  if(!target) {
    notify(
      hindi(
        "यह स्क्रीन अभी उपलब्ध नहीं है: " + screen,
        "This screen is not available: " + screen
      ),
      "error"
    );
    return false;
  }

  if(typeof window.go === "function") {
    window.go(screen);
    return true;
  }

  document.querySelectorAll(".screen").forEach(item => {
    item.classList.remove("active");
  });

  target.classList.add("active");

  return true;
}

/* All known app screens */

const ROUTES = [
  {
    id:"home",
    hi:["होम","डैशबोर्ड","मुख्य पेज"],
    en:["home","dashboard","main page"]
  },
  {
    id:"workspace",
    hi:["कार्य क्षेत्र","कार्यक्षेत्र","पेशा चुनो","पेशा बदलो"],
    en:["workspace","work area","choose trade","change trade"]
  },
  {
    id:"agent",
    hi:["ai एजेंट","एजेंट खोलो","मुख्य एजेंट"],
    en:["ai agent","open agent","main assistant"]
  },
  {
    id:"tasks",
    hi:["आज के काम","कामों की सूची","बाकी काम"],
    en:["today's tasks","my tasks","pending work"]
  },
  {
    id:"calculator",
    hi:["गणना","कैलकुलेटर","हिसाब केंद्र","गणना केंद्र"],
    en:["calculator","calculations","calculation centre"]
  },
  {
    id:"records",
    hi:["कार्य रिकॉर्ड","रिकॉर्ड","मेरी कमाई","कमाई"],
    en:["records","earnings","work records","payments"]
  },
  {
    id:"reminders",
    hi:["रिमाइंडर","अलार्म","याद दिलाओ"],
    en:["reminders","alarm","alarms"]
  },
  {
    id:"tools",
    hi:["उपकरण","औजार","उपकरण जानकारी"],
    en:["tools","equipment","tool information"]
  },
  {
    id:"safety",
    hi:["सुरक्षा","सुरक्षा केंद्र"],
    en:["safety","safety centre"]
  },
  {
    id:"profile",
    hi:["प्रोफाइल","प्रोफ़ाइल","सेटिंग"],
    en:["profile","settings"]
  },
  {
    id:"learning",
    hi:["सीखना","प्रशिक्षण","सीखने का केंद्र"],
    en:["learning","training","learn"]
  },
  {
    id:"schedule",
    hi:["ड्यूटी","समय सारणी","टाइमटेबल"],
    en:["duty","schedule","timetable"]
  },
  {
    id:"dynamic",
    hi:["डायनामिक","नया फीचर","नई सुविधा"],
    en:["dynamic","new feature","new tool"]
  }
];

function findRoute(query) {

  const q = query.toLowerCase();

  for(const route of ROUTES) {

    const patterns = [
      ...(route.hi || []),
      ...(route.en || [])
    ];

    if(patterns.some(word => q.includes(word.toLowerCase()))) {
      return route.id;
    }
  }

  return null;
}

/* ============================================================
   09. WEBSITE SEARCH ENGINE
============================================================ */

function searchWebsite(query) {

  const search = String(query || "").trim().toLowerCase();

  if(!search) return [];

  const words = search.split(/\s+/).filter(Boolean);

  const results = [];
  const seen = new Set();

  document.querySelectorAll(".screen").forEach(screen => {

    const selectors = [
      "h1","h2","h3",
      ".card.click",
      ".sb-learn-item",
      ".list-item"
    ].join(",");

    screen.querySelectorAll(selectors).forEach(element => {

      if(element.closest("#sb-ai-companion")) return;

      const text = (element.innerText || element.textContent || "")
        .replace(/\s+/g," ")
        .trim();

      if(!text) return;

      const lower = text.toLowerCase();

      const score = words.reduce((total,word) => {
        return total + (lower.includes(word) ? 1 : 0);
      },0);

      if(score === 0) return;

      const key = screen.id + "|" + text.slice(0,70);

      if(seen.has(key)) return;
      seen.add(key);

      results.push({
        screen:screen.id,
        element,
        text,
        score
      });

    });

  });

  results.sort((a,b) => b.score-a.score);

  return results.slice(0,10);
}

function showSearchResults(results) {

  const container = el("sb-ai-results");

  if(!container) return;

  container.innerHTML = "";

  if(!results.length) {

    const empty = document.createElement("div");
    empty.className = "sb-ai-result";

    empty.textContent = hindi(
      "कोई संबंधित सुविधा नहीं मिली। दूसरा शब्द खोजें।",
      "No matching feature found. Try another keyword."
    );

    container.appendChild(empty);
    return;
  }

  results.forEach(result => {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "sb-ai-result";

    button.textContent =
      "✦ " + result.text.slice(0,95);

    button.addEventListener("click",() => {

      openScreen(result.screen);

      if(result.element.classList.contains("click")) {
        result.element.click();
      } else {
        result.element.scrollIntoView({
          behavior:"smooth",
          block:"center"
        });
      }

      container.innerHTML = "";

      notify(
        hindi("संबंधित सुविधा खोल दी गई।","Matching feature opened."),
        "success"
      );
    });

    container.appendChild(button);
  });
}

/* ============================================================
   10. TASK MANAGEMENT
============================================================ */

function createTaskFromCommand(text) {

  const name = text.trim();

  if(!name) return false;

  const taskInput = el("taskName");

  if(!taskInput) return false;

  taskInput.value = name;

  if(el("taskTime")) el("taskTime").value = "";
  if(el("taskNote")) {
    el("taskNote").value = hindi(
      "AI एजेंट से जोड़ा गया",
      "Added through AI assistant"
    );
  }

  if(typeof window.addTask === "function") {
    window.addTask();
    return true;
  }

  return false;
}

function getTaskSummary() {

  try {

    if(typeof tasks === "undefined") {
      return hindi(
        "कार्य सूची उपलब्ध नहीं है।",
        "Task list is unavailable."
      );
    }

    const pending = tasks.filter(t => !t.done).length;
    const completed = tasks.filter(t => t.done).length;

    return hindi(
      "आपके कुल " + tasks.length +
      " काम दर्ज हैं। इनमें " + pending +
      " बाकी हैं और " + completed + " पूरे हो चुके हैं।",
      "You have " + tasks.length +
      " tasks. " + pending +
      " are pending and " + completed + " are completed."
    );

  } catch(error) {
    return hindi(
      "कार्य सूची पढ़ने में समस्या हुई।",
      "Unable to read the task list."
    );
  }
}

/* ============================================================
   11. EARNINGS AND RECORDS
============================================================ */

function getEarningsSummary() {

  try {

    if(typeof records === "undefined") {
      return hindi(
        "रिकॉर्ड उपलब्ध नहीं हैं।",
        "Records are unavailable."
      );
    }

    const total = records.reduce(
      (sum,item) => sum + Number(item.amount || 0),0
    );

    const paid = records.reduce(
      (sum,item) => sum + Number(item.paid || 0),0
    );

    const pending = Math.max(0,total-paid);

    return hindi(
      "आपकी दर्ज कुल राशि ₹" +
      total.toLocaleString("en-IN") +
      " है। प्राप्त भुगतान ₹" +
      paid.toLocaleString("en-IN") +
      " और बाकी भुगतान ₹" +
      pending.toLocaleString("en-IN") + " है।",
      "Your recorded total is ₹" +
      total.toLocaleString("en-IN") +
      ". Payment received: ₹" +
      paid.toLocaleString("en-IN") +
      ". Pending: ₹" +
      pending.toLocaleString("en-IN") + "."
    );

  } catch(error) {

    return hindi(
      "कमाई का रिकॉर्ड पढ़ने में समस्या हुई।",
      "Unable to read earnings records."
    );
  }
}

/* ============================================================
   12. LENGTH CONVERSION
============================================================ */

const UNITS = {
  "मीटर":"m",
  "meter":"m",
  "metre":"m",
  "meters":"m",
  "m":"m",

  "फीट":"ft",
  "feet":"ft",
  "foot":"ft",
  "ft":"ft",

  "इंच":"in",
  "inch":"in",
  "inches":"in",
  "in":"in",

  "सेंटीमीटर":"cm",
  "centimeter":"cm",
  "centimeters":"cm",
  "cm":"cm",

  "मिलीमीटर":"mm",
  "millimeter":"mm",
  "mm":"mm"
};

const UNIT_FACTORS = {
  mm:.001,
  cm:.01,
  m:1,
  ft:.3048,
  in:.0254
};

function convertCommand(query) {

  const pattern =
    /(-?\d+(?:\.\d+)?)\s*(मीटर|meter|metre|meters|m|फीट|feet|foot|ft|इंच|inch|inches|in|सेंटीमीटर|centimeter|centimeters|cm|मिलीमीटर|millimeter|mm)\s*(?:को|से|में|to|in|into)?\s*(मीटर|meter|metre|meters|m|फीट|feet|foot|ft|इंच|inch|inches|in|सेंटीमीटर|centimeter|centimeters|cm|मिलीमीटर|millimeter|mm)/i;

  const match = query.toLowerCase().match(pattern);

  if(!match) return null;

  const value = Number(match[1]);
  const from = UNITS[match[2]];
  const to = UNITS[match[3]];

  if(!UNIT_FACTORS[from] || !UNIT_FACTORS[to]) {
    return null;
  }

  const result =
    value * UNIT_FACTORS[from] / UNIT_FACTORS[to];

  return hindi(
    value + " " + from + " = " +
    Number(result.toFixed(4)) + " " + to + "।",
    value + " " + from + " = " +
    Number(result.toFixed(4)) + " " + to + "."
  );
}

/* ============================================================
   13. BASIC ARITHMETIC
============================================================ */

function calculateExpression(query) {

  const cleaned = query.replace(/,/g,"").trim();

  const match = cleaned.match(
    /^(-?\d+(?:\.\d+)?)\s*([+\-*\/×÷])\s*(-?\d+(?:\.\d+)?)$/
  );

  if(!match) return null;

  const a = Number(match[1]);
  const op = match[2];
  const b = Number(match[3]);

  let result;

  switch(op) {
    case "+": result = a+b; break;
    case "-": result = a-b; break;
    case "*":
    case "×": result = a*b; break;
    case "/":
    case "÷":
      if(b === 0) {
        return hindi(
          "शून्य से भाग नहीं किया जा सकता।",
          "Division by zero is not possible."
        );
      }
      result = a/b;
      break;
  }

  return hindi(
    "गणना का परिणाम " + Number(result.toFixed(4)) + " है।",
    "The calculation result is " + Number(result.toFixed(4)) + "."
  );
}

/* ============================================================
   14. MAIN COMMAND PROCESSOR
============================================================ */

async function processCommand(rawQuery) {

  const query = String(rawQuery || "").trim();

  if(!query) {
    return hindi(
      "कृपया अपना काम बताइए।",
      "Please tell me what you need."
    );
  }

  const q = query.toLowerCase();

  /* Greeting */

  if(
    ["नमस्ते","नमस्कार","हेलो","hello","hi","hey"]
      .some(word => q === word || q.startsWith(word+" "))
  ) {
    return hindi(
      "नमस्कार! मैं श्रमबोध मित्र AI हूँ। आपका कार्यक्षेत्र खोलने, काम जोड़ने, गणना करने और रिकॉर्ड संभालने में सहायता कर सकती हूँ। बताइए आज क्या करना है?",
      "Hello! I am ShramBodh Mitra AI. I can help you open your workspace, add tasks, calculate and manage work records. What would you like to do today?"
    );
  }

  /* Help */

  if(
    q.includes("क्या कर सकती") ||
    q.includes("क्या कर सकते") ||
    q.includes("help") ||
    q.includes("मदद") ||
    q.includes("सहायता")
  ) {
    return hindi(
      "मैं ये काम कर सकती हूँ:\n\n1. कार्यक्षेत्र खोलना\n2. काम जोड़ना और देखना\n3. कमाई और रिकॉर्ड दिखाना\n4. लंबाई रूपांतरण और गणना\n5. रिमाइंडर और ड्यूटी स्क्रीन खोलना\n6. उपकरण और सुरक्षा जानकारी दिखाना\n7. वेबसाइट में फीचर खोजना\n8. मेरी कार्यक्षेत्र टीम खोलना।",
      "I can help with:\n\n1. Opening workspaces\n2. Adding and viewing tasks\n3. Earnings and records\n4. Unit conversion and calculations\n5. Reminders and duty schedules\n6. Tools and safety information\n7. Searching website features\n8. Opening your work team."
    );
  }

  /* Add task before navigation matching */

  const addMatch = query.match(
    /(?:काम जोड़ो|नया काम जोड़ो|काम जोड़ें|add task|add a task)\s*[:\-–]?\s*(.+)/i
  );

  if(addMatch) {

    const name = addMatch[1].trim();

    if(createTaskFromCommand(name)) {

      openScreen("tasks");

      return hindi(
        "आपका काम सफलतापूर्वक जोड़ दिया गया है: " + name,
        "Your task was successfully added: " + name
      );
    }

    return hindi(
      "काम जोड़ने में समस्या हुई। कृपया आज के काम वाले पेज से कोशिश करें।",
      "Unable to add task. Please try from the Tasks page."
    );
  }

  /* Task summary */

  if(
    q.includes("कितने काम") ||
    q.includes("बाकी काम") ||
    q.includes("pending tasks") ||
    q.includes("show tasks")
  ) {
    openScreen("tasks");
    return getTaskSummary();
  }

  /* Earnings summary */

  if(
    q.includes("मेरी कमाई") ||
    q.includes("कुल कमाई") ||
    q.includes("कितना पैसा") ||
    q.includes("my earnings") ||
    q.includes("total earnings")
  ) {
    openScreen("records");
    return getEarningsSummary();
  }

  /* Contact team */

  if(
    q.includes("मेरी टीम") ||
    q.includes("संपर्क खोलो") ||
    q.includes("टीम खोलो") ||
    q.includes("my team") ||
    q.includes("contacts")
  ) {
    if(el("sbxTeamLauncher")) {
      el("sbxTeamLauncher").click();
      return hindi(
        "आपकी कार्यक्षेत्र टीम खोल दी है।",
        "Your work team panel is open."
      );
    }

    return hindi(
      "टीम संपर्क सुविधा उपलब्ध नहीं है।",
      "Team contacts are unavailable."
    );
  }

  /* Search */

  if(
    q.startsWith("खोजो ") ||
    q.startsWith("ढूंढो ") ||
    q.startsWith("search ")
  ) {

    const term = query.replace(
      /^(खोजो|ढूंढो|search)\s*/i,""
    );

    const results = searchWebsite(term);

    showSearchResults(results);

    return results.length
      ? hindi(
          "आपकी खोज से " + results.length +
          " संबंधित सुविधाएँ मिली हैं। परिणाम पर क्लिक करें।",
          "I found " + results.length +
          " matching features. Select a result."
        )
      : hindi(
          "इस शब्द से कोई सुविधा नहीं मिली।",
          "No matching feature was found."
        );
  }

  /* Length conversion */

  const converted = convertCommand(query);

  if(converted) {
    openScreen("calculator");
    return converted;
  }

  /* Basic math */

  const arithmetic = calculateExpression(query);

  if(arithmetic) {
    openScreen("calculator");
    return arithmetic;
  }

  /* Profile and personal settings */

  if(
    q.includes("मेरी प्रोफाइल") ||
    q.includes("प्रोफाइल बदलो") ||
    q.includes("profile") ||
    q.includes("settings")
  ) {
    openScreen("profile");
    return hindi(
      "आपकी प्रोफ़ाइल और सेटिंग खोल दी हैं।",
      "Your profile and settings are open."
    );
  }

  /* Route navigation */

  const route = findRoute(q);

  if(route) {

    openScreen(route);

    const routeNames = {
      home:["होम डैशबोर्ड खोल दिया है।","Home dashboard opened."],
      workspace:["आपका कार्यक्षेत्र खोल दिया है।","Your workspace opened."],
      agent:["मुख्य AI एजेंट खोल दिया है।","Main AI agent opened."],
      tasks:["आज के काम खोल दिए हैं।","Today's tasks opened."],
      calculator:["गणना केंद्र खोल दिया है।","Calculator opened."],
      records:["कार्य रिकॉर्ड खोल दिया है।","Work records opened."],
      reminders:["रिमाइंडर खोल दिए हैं।","Reminders opened."],
      tools:["उपकरणों की जानकारी खोल दी है।","Tools information opened."],
      safety:["सुरक्षा केंद्र खोल दिया है।","Safety centre opened."],
      profile:["प्रोफ़ाइल सेटिंग खोल दी है।","Profile settings opened."],
      learning:["सीखने का केंद्र खोल दिया है।","Learning centre opened."],
      schedule:["ड्यूटी समय-सारणी खोल दी है।","Duty timetable opened."],
      dynamic:["डायनामिक फीचर खोल दिया है।","Dynamic Feature Centre opened."]
    };

    return routeNames[route]
      ? routeNames[route][isEnglish()?1:0]
      : hindi("पेज खोल दिया है।","Page opened.");
  }

  /* Existing agent command system fallback */

  try {

    if(typeof window.agentAction === "function") {

      const result = window.agentAction(query);

      if(result && typeof result === "string") {
        return result;
      }
    }

  } catch(error) {
    console.warn("Existing command fallback failed:",error);
  }

  /* Safe response for unsupported requests */

  return hindi(
    "मैंने आपका सवाल पढ़ा है। इस संस्करण में मैं उपलब्ध ऐप सुविधाओं और स्थानीय कमांड से काम कर सकती हूँ। लेकिन अभी स्वतंत्र Generative AI की तरह हर सवाल का ज्ञान आधारित जवाब देने के लिए AI सर्वर/API कनेक्शन उपलब्ध नहीं है। आप मुझसे कार्यक्षेत्र खोलने, काम जोड़ने, गणना, कमाई, टीम या रिमाइंडर के बारे में पूछ सकते हैं।",
    "I have read your question. This version can operate available app features through local commands. However, unrestricted knowledge-based conversation requires a Generative AI server/API connection, which is not yet configured. You can ask me to open workspaces, add tasks, calculate, check earnings, open your team or reminders."
  );
}

/* ============================================================
   15. FLOATING AI ASSISTANT SEND
============================================================ */

async function sendFloatingAssistant() {

  const input = el("sb-ai-input");
  if(!input) return;

  const query = input.value.trim();

  if(!query) return;

  input.value = "";

  appendFloatingMessage(query,"user");

  const pending = appendFloatingMessage(
    hindi("समझ रही हूँ...","Working on it..."),
    "bot"
  );

  setAssistantStatus(
    hindi("● सोच रही हूँ...","● Thinking...")
  );

  try {

    const answer = await processCommand(query);

    if(pending) pending.textContent = answer;

    SB.lastResponse = answer;

    setAssistantStatus(
      hindi("● तैयार हूँ","● Ready")
    );

    if(el("sb-ai-chat")) {
      el("sb-ai-chat").scrollTop =
        el("sb-ai-chat").scrollHeight;
    }

    speakText(answer);

  } catch(error) {

    console.error(error);

    if(pending) {
      pending.textContent = hindi(
        "कुछ समस्या हुई। फिर से प्रयास करें।",
        "Something went wrong. Please try again."
      );
    }
  }
}

/* ============================================================
   16. MAIN AI AGENT SEND
============================================================ */

async function sendMainAssistant() {

  const input = el("chatInput");
  if(!input) return;

  const query = input.value.trim();

  if(!query) return;

  input.value = "";

  appendMainMessage(query,"user");

  const answer = await processCommand(query);

  setTimeout(() => {
    appendMainMessage(answer,"bot");
    speakText(answer);
  },180);
}

/* ============================================================
   17. QUICK ACTIONS
============================================================ */

function quickOpen(screen) {

  const valid = ROUTES.some(r => r.id === screen);

  if(!valid) return;

  openScreen(screen);

  const messages = {
    home:["होम खोल दिया।","Home opened."],
    workspace:["कार्यक्षेत्र खोल दिया।","Workspace opened."],
    agent:["AI एजेंट खोल दिया।","AI agent opened."],
    tasks:["आज के काम खोल दिए।","Tasks opened."],
    calculator:["गणना केंद्र खोल दिया।","Calculator opened."],
    records:["रिकॉर्ड खोल दिए।","Records opened."],
    reminders:["रिमाइंडर खोल दिए।","Reminders opened."],
    tools:["उपकरण खोल दिए।","Tools opened."],
    safety:["सुरक्षा केंद्र खोल दिया।","Safety opened."],
    learning:["सीखने का पेज खोल दिया।","Learning page opened."],
    schedule:["ड्यूटी टाइमटेबल खोल दिया।","Duty timetable opened."],
    dynamic:["नया फीचर केंद्र खोल दिया।","Dynamic features opened."]
  };

  if(messages[screen]) {
    notify(messages[screen][isEnglish()?1:0],"success");
  }
}

/* ============================================================
   18. EVENT CONNECTORS
============================================================ */

function connectButtons() {

  /* Floating assistant */

  const floatingVoice = el("sb-ai-launcher");

  if(floatingVoice) {
    floatingVoice.setAttribute("aria-label","Open ShramBodh AI Assistant");
  }

  /* Main menu accessibility */

  document.querySelectorAll(".nav button[data-screen]").forEach(button => {

    if(button.dataset.sbConnected) return;

    button.dataset.sbConnected = "true";

    button.addEventListener("keydown",event => {
      if(event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        button.click();
      }
    });

  });

  /* Language selector */

  const language = el("language");

  if(language && !language.dataset.sbConnected) {

    language.dataset.sbConnected = "true";

    language.addEventListener("change",event => {
      syncLanguage(event.target.value);
    });
  }

  /* Escape closes panels */

  document.addEventListener("keydown",event => {

    if(event.key === "Escape") {

      const panel = el("sb-ai-companion");

      if(panel) panel.classList.remove("open");
    }
  });
}

/* ============================================================
   19. GLOBAL FUNCTION CONNECTIONS
   Used by existing HTML inline onclick buttons
============================================================ */

window.sendAgent = sendMainAssistant;

window.sendMainAssistant = sendMainAssistant;

window.sbAiSend = sendFloatingAssistant;

window.sbAiSpeak = speakText;

window.say = speakText;

window.voiceInput = function() {
  startListening("chatInput");
};

window.sbAiVoice = function() {
  startListening("sb-ai-input");
};

window.sbAiQuick = quickOpen;

window.sbAiSearch = function() {

  const input = el("sb-ai-search-input");

  if(!input) return;

  const results = searchWebsite(input.value);

  SB.searchResults = results;

  showSearchResults(results);
};

window.sbAiSetLanguage = function(lang) {

  if(typeof window.setLanguage === "function") {
    window.setLanguage(lang);
  }

  SB.language = lang;

  syncLanguage(lang);
};

window.sbAiClose = function() {

  const panel = el("sb-ai-companion");

  if(panel) panel.classList.remove("open");

  const launcher = el("sb-ai-launcher");

  if(launcher) launcher.setAttribute("aria-expanded","false");
};

window.sbAiStopSpeaking = stopSpeaking;

/* ============================================================
   20. APP INITIALIZATION
============================================================ */

function initializeShramBodh() {

  if(SB.initialized) return;

  SB.initialized = true;

  connectButtons();

  syncLanguage(getLanguage());

  console.log(
    "%cShramBodh Mitra AI",
    "color:#35d9df;font-size:20px;font-weight:bold"
  );

  console.log(
    "Main JavaScript Engine Initialized",
    SB.version
  );
}

/* Handle both bottom-loaded and head-loaded script */

if(document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    initializeShramBodh,
    {once:true}
  );

} else {

  initializeShramBodh();
}

/* ============================================================
   21. PUBLIC APP CONTROL
============================================================ */

window.ShramBodh = {

  version:SB.version,

  navigate:openScreen,

  search:searchWebsite,

  speak:speakText,

  stopSpeaking:stopSpeaking,

  listen:startListening,

  command:processCommand,

  notify:notify,

  getLanguage:getLanguage,

  getStatus:() => ({
    language:getLanguage(),
    speaking:SB.speaking,
    listening:SB.listening,
    initialized:SB.initialized
  })

};

})();
/* ============================================================
   SHRAMBODH BACKGROUND ROBOT ENGINE
   Append AFTER existing script.js IIFE.
============================================================ */

(() => {
  "use strict";

  function installBackgroundRobot() {

    if(document.getElementById("sb-robot-background")) return;

    const app =
      document.querySelector("body > .app") ||
      document.querySelector(".app");

    if(!app) {
      console.warn("ShramBodh app container not found.");
      return;
    }

    const stage = document.createElement("div");
    stage.id = "sb-robot-background";
    stage.setAttribute("aria-hidden","true");

    const keyboard = Array.from(
      {length:30},
      () => "<i></i>"
    ).join("");

    stage.innerHTML = `
      <div class="sb-robot-atmosphere"></div>

      <div class="sb-robot-hud sb-hud-top">
        <div class="sb-hud-title">
          SHRAMBODH // NEURAL CORE
        </div>

        <div class="sb-hud-micro" data-sb-hud-status>
          SYSTEM READY
          LOCAL MODULES ONLINE
          WAITING FOR USER INPUT
        </div>

        <div class="sb-hud-line">
          <span style="--w:78%"></span>
        </div>

        <div class="sb-hud-line">
          <span style="--w:56%"></span>
        </div>

        <div class="sb-hud-line">
          <span style="--w:88%"></span>
        </div>
      </div>

      <div class="sb-robot-hud sb-hud-side">
        <div class="sb-hud-title">
          INTERFACE MONITOR
        </div>

        <div class="sb-hud-micro">
          VOICE  : READY
          SEARCH : READY
          TASKS  : READY
          DISPLAY: ACTIVE
        </div>

        <div class="sb-hud-line">
          <span style="--w:91%"></span>
        </div>

        <div class="sb-hud-line">
          <span style="--w:68%"></span>
        </div>
      </div>

      <div class="sb-robot-hud sb-hud-bottom">
        <div class="sb-hud-title">
          HOLOGRAPHIC CONTROL SURFACE
        </div>

        <div class="sb-hud-keyboard">
          ${keyboard}
        </div>
      </div>

      <div class="sb-robot-image-wrap">
        <img
          class="sb-robot-image"
          src="./assets/robot-body.png"
          alt=""
          draggable="false"
        >
      </div>
    `;

    /* Keep the background robot separate from the Hero robot. */
    document.body.insertBefore(stage,app);

    const image = stage.querySelector(".sb-robot-image");

    image.addEventListener("load",() => {
      console.info("Background robot loaded successfully.");
    },{once:true});

    image.addEventListener("error",() => {
      console.error(
        "Robot image missing. Check assets/robot-body.png"
      );
    },{once:true});

    /* Decorative HUD status cycle */
    const status = stage.querySelector("[data-sb-hud-status]");

    const states = [
      "SYSTEM READY\nLOCAL MODULES ONLINE\nWAITING FOR USER INPUT",
      "SCANNING INTERFACE\nWORKSPACE MODULES READY\nDISPLAY SYNCHRONIZED",
      "VOICE CHANNEL READY\nSEARCH MODULE ONLINE\nINPUT MONITOR ACTIVE",
      "HOLOGRAPHIC DISPLAY\nCONTROL SURFACE READY\nSYSTEM STANDBY"
    ];

    let index = 0;

    const reducedMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if(!reducedMotion && status) {
      window.setInterval(() => {
        index = (index+1)%states.length;
        status.textContent = states[index];
      },4200);
    }

    /* User activity reaction */
    let reactionTimer = null;

    function reactToUser() {

      document.body.classList.add("sb-robot-reacting");

      window.clearTimeout(reactionTimer);

      reactionTimer = window.setTimeout(() => {
        document.body.classList.remove("sb-robot-reacting");
      },950);
    }

    document.addEventListener("click",event => {

      if(event.target.closest("#sb-robot-background")) return;

      reactToUser();

    },true);

    document.addEventListener("keydown",event => {

      if(event.key==="Enter" || event.key===" ") {
        reactToUser();
      }

    },true);

    document.addEventListener("input",event => {

      if(
        event.target.matches("input,textarea,select") &&
        !event.target.closest("#sb-robot-background")
      ) {
        reactToUser();
      }

    },true);

    /* Optional local control */
    window.SBBackgroundRobot = {
      react:reactToUser,

      setStatus(message) {
        if(status) status.textContent = String(message);
      }
    };
  }

  if(document.readyState==="loading") {

    document.addEventListener(
      "DOMContentLoaded",
      installBackgroundRobot,
      {once:true}
    );

  } else {

    installBackgroundRobot();

  }

})();
/* ============================================================
   SHRAMBODH MITRA AI — APPENDED ROBOT EYE, POSE & TOUCH HOLO-SCREEN ENGINE
   ============================================================ */

(() => {
  "use strict";

  const state = {
    eye: "blue",
    pose: "idle",
    lastTouchTime: 0
  };

  function getStatusLabel() {
    const eyeHindi = state.eye === "yellow" ? "पीली" : "नीली";
    const poseHindi =
      state.pose === "dance" ? "डांस मोड" :
      state.pose === "sit" ? "बैठना मोड" : "सामान्य";
    return `आँख: ${eyeHindi} | मुद्रा: ${poseHindi} | मोड: ऑफलाइन लोकल`;
  }

  function applyRobotVisuals() {
    document.body.setAttribute("data-sb-eye", state.eye);

    const bgRobot = document.getElementById("sb-robot-background");
    if (bgRobot) {
      bgRobot.classList.remove("sb-pose-dance", "sb-pose-sit", "sb-pose-idle");
      bgRobot.classList.add(`sb-pose-${state.pose}`);
    }

    const readout = document.getElementById("sbHoloStatusText");
    if (readout) {
      readout.textContent = getStatusLabel();
    }
  }

  function openHoloScreen() {
    const stage = document.getElementById("sb-touch-holo-stage");
    if (stage) {
      stage.style.display = "grid";
      applyRobotVisuals();
    }
  }

  function closeHoloScreen() {
    const stage = document.getElementById("sb-touch-holo-stage");
    if (stage) {
      stage.style.display = "none";
    }
  }

  function bindHoloControls() {
    const trigger = document.getElementById("sbHoloTriggerBtn");
    if (trigger && !trigger.dataset.sbBound) {
      trigger.dataset.sbBound = "true";
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        openHoloScreen();
      });
    }

    document.querySelectorAll("[data-sb-holo-close]").forEach((el) => {
      if (el.dataset.sbBound) return;
      el.dataset.sbBound = "true";
      el.addEventListener("click", closeHoloScreen);
    });

    document.querySelectorAll("[data-sb-eye]").forEach((btn) => {
      if (btn.dataset.sbBound) return;
      btn.dataset.sbBound = "true";
      btn.addEventListener("click", () => {
        state.eye = btn.getAttribute("data-sb-eye") === "yellow" ? "yellow" : "blue";
        applyRobotVisuals();
      });
    });

    document.querySelectorAll("[data-sb-pose]").forEach((btn) => {
      if (btn.dataset.sbBound) return;
      btn.dataset.sbBound = "true";
      const p = btn.getAttribute("data-sb-pose");
      btn.addEventListener("click", () => {
        state.pose = (p === "dance" || p === "sit") ? p : "idle";
        applyRobotVisuals();
      });
    });

    document.querySelectorAll("[data-sb-go]").forEach((btn) => {
      if (btn.dataset.sbBound) return;
      btn.dataset.sbBound = "true";
      btn.addEventListener("click", () => {
        const targetScreen = btn.getAttribute("data-sb-go");
        if (typeof window.ShramBodh?.navigate === "function") {
          window.ShramBodh.navigate(targetScreen);
        } else if (typeof window.go === "function") {
          window.go(targetScreen);
        }
        closeHoloScreen();
      });
    });

    // Touch / click on empty background or robot area opens digital screen
    document.addEventListener("pointerdown", (event) => {
      const target = event.target;
      if (!target) return;
      if (target.closest("#sb-touch-holo-stage, .sidebar, .topbar, button, input, select, textarea, a")) {
        return;
      }
      const now = Date.now();
      if (now - state.lastTouchTime < 450) return;
      state.lastTouchTime = now;

      if (target.closest("#sb-robot-background") || target.classList.contains("content") || target.classList.contains("main")) {
        openHoloScreen();
      }
    }, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bindHoloControls();
      applyRobotVisuals();
    }, { once: true });
  } else {
    bindHoloControls();
    applyRobotVisuals();
  }
})();/* ============================================================
   SHRAMBODH // ORBITING DIGITAL SCREENS & EYE STREAM (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  function mountOrbitingScreens() {
    const stage = document.getElementById("sb-robot-background");
    if (!stage || stage.querySelector(".sb-orbit-ring")) return;

    const ring = document.createElement("div");
    ring.className = "sb-orbit-ring";
    ring.setAttribute("aria-hidden", "true");

    ring.innerHTML = `
      <div class="sb-eye-beam"></div>
      <div class="sb-orbit-spinner">
        <div class="sb-holo-card s1">
          <b>CORE // CODE STREAM</b>
          <pre>const sync = true;
scan("tasks", "records");
link("eye-optic") -> active;</pre>
        </div>
        <div class="sb-holo-card s2">
          <b>CYBER CITY // DUBAI GRID</b>
          <pre>SECTOR: MEGA-TOWERS
NODE: 07-SKYLINE
TRAFFIC: FLOW-OPTIC</pre>
        </div>
        <div class="sb-holo-card s3">
          <b>NEURAL // OPTIC IN-OUT</b>
          <pre>stream.in  [=====>]
stream.out [=====>]
buffer: 99.4% LOCAL</pre>
        </div>
        <div class="sb-holo-card s4">
          <b>SHRAMBODH // HUD MATRIX</b>
          <pre>UI: GLASS-LAYER
TOUCH: NON-BLOCKING
STATUS: STANDBY</pre>
        </div>
      </div>
    `;

    stage.appendChild(ring);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountOrbitingScreens, { once: true });
  } else {
    mountOrbitingScreens();
  }
})();/* ============================================================
   SHRAMBODH // RED LIGHT-ROBOT & BIG SCREEN LOOP (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  function mountRedLightRobotStage() {
    const host = document.getElementById("sb-robot-background") || document.body;
    if (!host || document.getElementById("sbRedLightStage")) return;

    const stage = document.createElement("div");
    stage.id = "sbRedLightStage";
    stage.className = "sb-red-light-stage";
    stage.setAttribute("aria-hidden", "true");

    stage.innerHTML = `
      <div class="sb-big-bg-screen">
        <div class="sb-big-screen-bar">
          <span>STAGE // MATRIX-SCREEN</span>
          <span>LIGHT-CORE ACTIVE</span>
        </div>
        <div class="sb-app-grid">
          <span></span>
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>

      <div class="sb-light-app-win w1">
        <div class="sb-app-head">[APP-01] OPEN // CUT</div>
        <div class="sb-app-grid">
          <span></span>
          <span></span>
        </div>
      </div>

      <div class="sb-light-app-win w2">
        <div class="sb-app-head">[APP-02] MERGE // CLOSE</div>
        <div class="sb-app-grid">
          <span></span>
          <span></span>
        </div>
      </div>

      <div class="sb-red-light-bot">
        <svg viewBox="0 0 120 180" width="100%" height="100%">
          <defs>
            <linearGradient id="sbRedLightGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ff9eb0" />
              <stop offset="50%" stop-color="#ff3355" />
              <stop offset="100%" stop-color="#b80028" />
            </linearGradient>
          </defs>
          <circle cx="60" cy="30" r="16" fill="none" stroke="url(#sbRedLightGrad)" stroke-width="2.5" />
          <circle cx="54" cy="29" r="3" fill="#ffd6de" />
          <circle cx="66" cy="29" r="3" fill="#ffd6de" />
          <rect x="42" y="50" width="36" height="54" rx="10" fill="rgba(255,45,85,0.16)" stroke="url(#sbRedLightGrad)" stroke-width="2.5" />
          <g class="sb-red-arm-work">
            <line x1="78" y1="62" x2="106" y2="82" stroke="url(#sbRedLightGrad)" stroke-width="4" stroke-linecap="round" />
            <circle cx="108" cy="83" r="4" fill="#ff8fa3" />
          </g>
          <line x1="42" y1="62" x2="18" y2="92" stroke="url(#sbRedLightGrad)" stroke-width="4" stroke-linecap="round" />
          <line x1="50" y1="104" x2="42" y2="152" stroke="url(#sbRedLightGrad)" stroke-width="4.5" stroke-linecap="round" />
          <line x1="70" y1="104" x2="78" y2="152" stroke="url(#sbRedLightGrad)" stroke-width="4.5" stroke-linecap="round" />
        </svg>
      </div>
    `;

    host.appendChild(stage);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountRedLightRobotStage, { once: true });
  } else {
    mountRedLightRobotStage();
  }
})();
/* ============================================================
   SHRAMBODH // 3D SPATIAL GLASS CONTROLLER (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  function ensureSpatialGlassOverlay() {
    if (document.getElementById("sbSpatialGlassOverlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "sbSpatialGlassOverlay";
    overlay.setAttribute("aria-hidden", "true");

    overlay.innerHTML = `
      <div class="sb-spatial-backdrop" data-sb-spatial-close></div>
      <div class="sb-spatial-stage" id="sbSpatialStage">
        <div class="sb-spatial-top">
          <strong>3D ग्लास वर्कफ़्लो दृश्य</strong>
          <button type="button" class="sb-spatial-close" data-sb-spatial-close>बंद करें</button>
        </div>
        <div class="sb-spatial-grid">
          <div class="sb-glass-tile">
            <h4>कार्य व डैशबोर्ड</h4>
            <p>वर्तमान कार्य और स्थिति का ग्लास पैनल</p>
            <div class="sb-glass-bars">
              <i style="--h:45%"></i>
              <i style="--h:75%"></i>
              <i style="--h:60%"></i>
              <i style="--h:92%"></i>
              <i style="--h:68%"></i>
            </div>
          </div>
          <div class="sb-glass-tile">
            <h4>गणना व आँकड़े</h4>
            <p>त्वरित गणना और आंकड़ा स्तर दृश्य</p>
            <div class="sb-glass-bars">
              <i style="--h:80%"></i>
              <i style="--h:55%"></i>
              <i style="--h:88%"></i>
              <i style="--h:50%"></i>
              <i style="--h:74%"></i>
            </div>
          </div>
          <div class="sb-glass-tile">
            <h4>रिकॉर्ड व भुगतान</h4>
            <p>दर्ज रिकॉर्ड और स्थिति का ग्लास कार्ड</p>
            <div class="sb-glass-bars">
              <i style="--h:62%"></i>
              <i style="--h:84%"></i>
              <i style="--h:70%"></i>
              <i style="--h:95%"></i>
              <i style="--h:58%"></i>
            </div>
          </div>
          <div class="sb-glass-tile">
            <h4>रिमाइंडर व समय</h4>
            <p>समय-सारणी और रिमाइंडर दृश्य</p>
            <div class="sb-glass-bars">
              <i style="--h:52%"></i>
              <i style="--h:78%"></i>
              <i style="--h:66%"></i>
              <i style="--h:85%"></i>
              <i style="--h:64%"></i>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const stage = document.getElementById("sbSpatialStage");
    overlay.addEventListener("pointermove", (e) => {
      if (!stage) return;
      const rect = overlay.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      stage.style.transform = `rotateY(${nx * 12}deg) rotateX(${-ny * 12}deg)`;
    });

    overlay.addEventListener("pointerleave", () => {
      if (stage) stage.style.transform = "rotateY(0deg) rotateX(0deg)";
    });

    overlay.querySelectorAll("[data-sb-spatial-close]").forEach((el) => {
      el.addEventListener("click", () => {
        overlay.classList.remove("is-open");
        overlay.setAttribute("aria-hidden", "true");
      });
    });

    // Open 3D glass workflow overlay on non-control touch/click
    document.addEventListener("click", (event) => {
      const target = event.target;
      if (!target) return;
      if (target.closest("#sbSpatialGlassOverlay, .sidebar, .topbar, button, input, select, textarea, a")) {
        return;
      }
      if (target.closest("#sb-robot-background") || target.classList.contains("content")) {
        overlay.classList.add("is-open");
        overlay.setAttribute("aria-hidden", "false");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureSpatialGlassOverlay, { once: true });
  } else {
    ensureSpatialGlassOverlay();
  }
})();/* ============================================================
   SHRAMBODH // BIG BLUE ROBOT SCREEN, CLICK & MIMIC ENGINE (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  let absorbTimer = null;
  let mimicTimer = null;

  function ensureBigBlueStage() {
    if (document.getElementById("sbBigBlueStage")) return;

    const stage = document.createElement("div");
    stage.id = "sbBigBlueStage";
    stage.setAttribute("data-mode", "idle");

    stage.innerHTML = `
      <div class="sb-big-screen-backdrop" title="क्लिक करें: हाय/हेलो/डांस | दोबारा क्लिक पर स्क्रीन बंद"></div>
      <div class="sb-blue-badge" id="sbBlueBotBadge">नीला रोबोट तैयार — क्लिक करें</div>
      <div class="sb-blue-hero-bot" id="sbBlueHeroBot">
        <svg viewBox="0 0 300 440" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="sbBlueGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#7be8ff" />
              <stop offset="55%" stop-color="#3987ff" />
              <stop offset="100%" stop-color="#143a8a" />
            </linearGradient>
          </defs>
          <g class="sb-blue-bot-body">
            <rect x="108" y="135" width="84" height="120" rx="20" fill="rgba(20,58,138,0.45)" stroke="url(#sbBlueGrad)" stroke-width="3" />
            <circle cx="150" cy="76" r="42" fill="rgba(25,74,168,0.42)" stroke="url(#sbBlueGrad)" stroke-width="3" />
            <circle cx="134" cy="72" r="7" fill="#9ef6ff" />
            <circle cx="166" cy="72" r="7" fill="#9ef6ff" />
            <rect class="sb-blue-mouth" x="135" y="90" width="30" height="6" rx="3" fill="#6de8ff" />
          </g>
          <g class="sb-blue-arm-l">
            <rect x="74" y="146" width="24" height="98" rx="11" fill="rgba(35,95,205,0.42)" stroke="url(#sbBlueGrad)" stroke-width="3" />
          </g>
          <g class="sb-blue-arm-r">
            <rect x="202" y="146" width="24" height="98" rx="11" fill="rgba(35,95,205,0.42)" stroke="url(#sbBlueGrad)" stroke-width="3" />
          </g>
          <g class="sb-blue-leg-l">
            <rect x="112" y="260" width="28" height="125" rx="12" fill="rgba(22,64,148,0.45)" stroke="url(#sbBlueGrad)" stroke-width="3" />
          </g>
          <g class="sb-blue-leg-r">
            <rect x="160" y="260" width="28" height="125" rx="12" fill="rgba(22,64,148,0.45)" stroke="url(#sbBlueGrad)" stroke-width="3" />
          </g>
        </svg>
      </div>
    `;

    document.body.appendChild(stage);

    const backdrop = stage.querySelector(".sb-big-screen-backdrop");
    const badge = document.getElementById("sbBlueBotBadge");
    let step = 0;

    function triggerMimic(durationMs = 2600) {
      stage.classList.add("is-mimicking");
      clearTimeout(mimicTimer);
      mimicTimer = setTimeout(() => {
        stage.classList.remove("is-mimicking");
      }, durationMs);
    }

    function openAndCycle(customMode) {
      clearTimeout(absorbTimer);
      stage.classList.remove("is-absorbing");
      stage.classList.add("is-active");

      const modes = ["hi", "dance", "absorb"];
      const mode = customMode || modes[step % modes.length];
      step += 1;

      if (mode === "absorb") {
        stage.setAttribute("data-mode", "idle");
        stage.classList.add("is-absorbing");
        if (badge) badge.textContent = "रोबोट स्क्रीन के अंदर समा रहा है...";
        absorbTimer = setTimeout(() => {
          stage.classList.remove("is-active", "is-absorbing");
        }, 420);
        return;
      }

      stage.setAttribute("data-mode", mode);
      if (badge) {
        badge.textContent = mode === "hi"
          ? "हाय / हेलो! (क्लिक या बोलने पर प्रतिक्रिया)"
          : "डांस मोड सक्रिय! (अगला क्लिक: स्क्रीन में समाएगा)";
      }
      triggerMimic(2400);
    }

    if (backdrop) {
      backdrop.addEventListener("click", (e) => {
        e.stopPropagation();
        openAndCycle();
      });
    }

    // Trigger when user speaks via speechSynthesis or types/submits a message
    const origSpeak = window.speechSynthesis && window.speechSynthesis.speak;
    if (origSpeak && !window.speechSynthesis._sbMimicWrapped) {
      window.speechSynthesis._sbMimicWrapped = true;
      window.speechSynthesis.speak = function(utterance) {
        if (stage.classList.contains("is-active")) {
          triggerMimic(3500);
        }
        return origSpeak.apply(this, arguments);
      };
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && stage.classList.contains("is-active")) {
        triggerMimic(2400);
      }
    });

    // Global helper to summon the big screen & blue robot on demand
    window.summonShramBodhBlueRobot = function(mode = "hi") {
      openAndCycle(mode);
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureBigBlueStage, { once: true });
  } else {
    ensureBigBlueStage();
  }
})();/* ============================================================
   SHRAMBODH MITRA AI // AUTO VOICE & SCREEN ANNOUNCER (APPEND AT END)
   Works offline via browser SpeechSynthesis (Hindi + English, No API)
   ============================================================ */

(() => {
  "use strict";

  const VOICE_STATE = {
    welcomedOnTouch: false,
    lastSpokenText: "",
    lastSpokenAt: 0,
    recognition: null
  };

  function getActiveLang() {
    try {
      if (typeof window.ShramBodh?.getLanguage === "function") {
        return window.ShramBodh.getLanguage() === "en" ? "en" : "hi";
      }
      const sel = document.getElementById("language");
      if (sel && sel.value) {
        return sel.value === "en" ? "en" : "hi";
      }
    } catch (_) {}
    return "hi";
  }

  function pickMsg(hiText, enText) {
    return getActiveLang() === "en" ? enText : hiText;
  }

  function speakOut(text, force = false) {
    const clean = String(text || "").trim();
    if (!clean) return;
    if (!("speechSynthesis" in window)) return;

    const now = Date.now();
    if (!force && clean === VOICE_STATE.lastSpokenText && now - VOICE_STATE.lastSpokenAt < 1400) {
      return;
    }
    VOICE_STATE.lastSpokenText = clean;
    VOICE_STATE.lastSpokenAt = now;

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      const isEn = getActiveLang() === "en";
      utter.lang = isEn ? "en-IN" : "hi-IN";
      utter.rate = 0.96;
      utter.pitch = 1.05;

      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const matchVoice =
        voices.find(v => v.lang && v.lang.toLowerCase() === utter.lang.toLowerCase()) ||
        voices.find(v => v.lang && v.lang.toLowerCase().startsWith(isEn ? "en" : "hi"));

      if (matchVoice) {
        utter.voice = matchVoice;
      }

      window.speechSynthesis.speak(utter);
    } catch (err) {
      console.warn("Speech output error:", err);
    }
  }

  function getScreenTitle(screenId) {
    const screenEl = document.getElementById(screenId);
    if (screenEl) {
      const heading = screenEl.querySelector("h1, h2, h3");
      if (heading && heading.textContent.trim()) {
        return heading.textContent.trim();
      }
    }

    const navBtn = document.querySelector(`.nav button[data-screen="${screenId}"]`);
    if (navBtn && navBtn.textContent.trim()) {
      return navBtn.textContent.trim().replace(/\s+/g, " ");
    }

    const map = {
      home: pickMsg("होम डैशबोर्ड", "Home Dashboard"),
      workspace: pickMsg("कार्य क्षेत्र", "Workspace"),
      agent: pickMsg("AI एजेंट", "AI Agent"),
      tasks: pickMsg("आज के काम", "Today's Tasks"),
      calculator: pickMsg("गणना केंद्र", "Calculator"),
      records: pickMsg("कार्य रिकॉर्ड", "Work Records"),
      reminders: pickMsg("रिमाइंडर और अलार्म", "Reminders and Alarm"),
      tools: pickMsg("उपकरण और जानकारी", "Tools and Information"),
      safety: pickMsg("सुरक्षा केंद्र", "Safety Centre"),
      profile: pickMsg("प्रोफाइल और सेटिंग", "Profile and Settings"),
      learning: pickMsg("सीखना और प्रशिक्षण", "Learning and Training"),
      schedule: pickMsg("ड्यूटी और समय-सारणी", "Duty Schedule"),
      dynamic: pickMsg("नया फीचर केंद्र", "Dynamic Features")
    };

    return map[screenId] || screenId;
  }

  function announceScreenOpened(screenId) {
    if (!screenId) return;
    const title = getScreenTitle(screenId);
    const msg = pickMsg(
      `${title} वाला ऑप्शन खुल गया है।`,
      `${title} option has opened.`
    );
    speakOut(msg, true);
  }

  function speakNoApiGuidance() {
    const msg = pickMsg(
      "मैं आपकी हर बात का जवाब नहीं दे सकती क्योंकि मेरे में एपीआई उपलब्ध नहीं है। लेकिन आप यहाँ से क्लिक करके आराम से काम कर सकते हैं।",
      "I cannot answer every question because API is not available in me. However, you can click here and easily do your work."
    );
    speakOut(msg, true);
  }

  function speakGreetingAndHelp() {
    const msg = pickMsg(
      "हाय, मैं आपको देख पा रही हूँ और सुन पा रही हूँ। बताइए मैं आपके आगे क्या मदद कर सकती हूँ?",
      "Hi, I can see you and hear you. Tell me, how can I help you further?"
    );
    speakOut(msg, true);
  }

  function hookNavigationAndAgent() {
    if (typeof window.go === "function" && !window.go._sbVoiceWrapped) {
      const origGo = window.go;
      window.go = function(screenId, ...rest) {
        const res = origGo.apply(this, [screenId, ...rest]);
        setTimeout(() => announceScreenOpened(screenId), 80);
        return res;
      };
      window.go._sbVoiceWrapped = true;
    }

    if (window.ShramBodh && typeof window.ShramBodh.navigate === "function" && !window.ShramBodh.navigate._sbVoiceWrapped) {
      const origNav = window.ShramBodh.navigate;
      window.ShramBodh.navigate = function(screenId, ...rest) {
        const res = origNav.apply(this, [screenId, ...rest]);
        setTimeout(() => announceScreenOpened(screenId), 80);
        return res;
      };
      window.ShramBodh.navigate._sbVoiceWrapped = true;
    }

    if (typeof window.processCommand === "function" && !window.processCommand._sbVoiceWrapped) {
      const origProcess = window.processCommand;
      window.processCommand = async function(rawQuery, ...rest) {
        const q = String(rawQuery || "").trim().toLowerCase();
        const isGreeting = ["नमस्ते", "नमस्कार", "हेलो", "हाय", "hello", "hi", "hey"].some(
          w => q === w || q.startsWith(w + " ")
        );

        if (isGreeting) {
          speakGreetingAndHelp();
        } else if (q) {
          speakNoApiGuidance();
        }

        const out = await origProcess.apply(this, [rawQuery, ...rest]);
        return out;
      };
      window.processCommand._sbVoiceWrapped = true;
    }
  }

  function hookDomEvents() {
    document.addEventListener("pointerdown", (event) => {
      const target = event.target;
      if (!target) return;

      if (!VOICE_STATE.welcomedOnTouch) {
        VOICE_STATE.welcomedOnTouch = true;
        speakGreetingAndHelp();
        return;
      }

      const navBtn = target.closest(".nav button[data-screen]");
      if (navBtn) {
        const sid = navBtn.getAttribute("data-screen");
        setTimeout(() => announceScreenOpened(sid), 80);
        return;
      }

      const clickable = target.closest("button, [role='button'], .card.click, .sb-holo-chip");
      if (clickable) {
        const label = (clickable.innerText || clickable.getAttribute("aria-label") || clickable.title || "")
          .replace(/\s+/g, " ")
          .trim();

        if (/अलार्म|रिमाइंडर|alarm|reminder/i.test(label)) {
          speakOut(
            pickMsg(
              "यह अलार्म वाला ऑप्शन खुल गया है।",
              "This alarm option has opened."
            ),
            true
          );
          return;
        }

        if (label) {
          speakOut(
            pickMsg(
              `${label} वाला ऑप्शन खुल गया है।`,
              `${label} option has opened.`
            )
          );
        }
      }
    }, { passive: true });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        const active = document.activeElement;
        if (active && (active.id === "chatInput" || active.id === "sb-ai-input")) {
          setTimeout(() => speakNoApiGuidance(), 120);
        }
      }
    });

    const langSelect = document.getElementById("language");
    if (langSelect && !langSelect.dataset.sbVoiceLangBound) {
      langSelect.dataset.sbVoiceLangBound = "true";
      langSelect.addEventListener("change", () => {
        const isEn = langSelect.value === "en";
        speakOut(
          isEn
            ? "Language set to English. Click any option to work."
            : "भाषा हिंदी कर दी गई है। काम करने के लिए किसी भी विकल्प पर क्लिक करें।",
          true
        );
      });
    }
  }

  function startOfflineMicListener() {return; // Microphone only starts after user clicks the mic button
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec || VOICE_STATE.recognition) return;

    try {
      const rec = new SpeechRec();
      rec.lang = getActiveLang() === "en" ? "en-IN" : "hi-IN";
      rec.continuous = true;
      rec.interimResults = false;

      rec.onresult = () => {
        speakNoApiGuidance();
      };

      rec.onerror = () => {
        // Ignore mic permission errors so app continues normally
      };

      rec.onend = () => {
        if (document.visibilityState === "visible") {
          try {
            rec.lang = getActiveLang() === "en" ? "en-IN" : "hi-IN";
            rec.start();
          } catch (_) {}
        }
      };

      VOICE_STATE.recognition = rec;
      rec.start();
    } catch (_) {}
  }

  function initVoiceEngine() {
    hookNavigationAndAgent();
    hookDomEvents();
    if ("speechSynthesis" in window && typeof window.speechSynthesis.getVoices === "function") {
      window.speechSynthesis.getVoices();
    }
    startOfflineMicListener();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initVoiceEngine, { once: true });
  } else {
    initVoiceEngine();
  }
})();/* ============================================================
   SHRAMBODH MITRA AI // FULL VOICE, SAVED NAME & IDLE CREATOR INTRO
   Append at the VERY END of script.js (No external API)
   ============================================================ */

(() => {
  "use strict";

  const ENGINE = {
    welcomed: false,
    speaking: false,
    lastActivity: Date.now(),
    lastIdleIntro: 0,
    lastNameAnnounced: 0,
    recognition: null,
    micActive: false
  };

  function getLang() {
    try {
      if (typeof window.ShramBodh?.getLanguage === "function") {
        return window.ShramBodh.getLanguage() === "en" ? "en" : "hi";
      }
      const sel = document.getElementById("language");
      if (sel && sel.value) return sel.value === "en" ? "en" : "hi";
    } catch (_) {}
    return "hi";
  }

  function tr(hi, en) {
    return getLang() === "en" ? en : hi;
  }

  function getSavedUserName() {
    try {
      // Check common input fields first
      const candidateIds = ["userName", "profileName", "name", "workerName", "fullName"];
      for (const id of candidateIds) {
        const node = document.getElementById(id);
        if (node && typeof node.value === "string" && node.value.trim()) {
          return node.value.trim();
        }
      }

      // Scan localStorage for any saved name/profile object or string
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i) || "";
        const raw = localStorage.getItem(key);
        if (!raw) continue;

        if (/name|user|profile/i.test(key) && !raw.trim().startsWith("{") && !raw.trim().startsWith("[")) {
          if (raw.trim().length > 1 && raw.trim().length < 60) {
            return raw.trim();
          }
        }

        if (raw.trim().startsWith("{")) {
          const parsed = JSON.parse(raw);
          const found = parsed?.name || parsed?.userName || parsed?.profileName || parsed?.user?.name;
          if (typeof found === "string" && found.trim()) {
            return found.trim();
          }
        }
      }
    } catch (_) {}
    return "";
  }

  function markActive() {
    ENGINE.lastActivity = Date.now();
  }

  function speakNow(text, { force = false, onDone = null } = {}) {
    const clean = String(text || "").trim();
    if (!clean || !("speechSynthesis" in window)) {
      if (typeof onDone === "function") onDone();
      return;
    }

    try {
      if (force) {
        window.speechSynthesis.cancel();
      }

      const utter = new SpeechSynthesisUtterance(clean);
      const isEn = getLang() === "en";
      utter.lang = isEn ? "en-IN" : "hi-IN";
      utter.rate = 0.96;
      utter.pitch = 1.05;

      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const voice =
        voices.find(v => v.lang && v.lang.toLowerCase() === utter.lang.toLowerCase()) ||
        voices.find(v => v.lang && v.lang.toLowerCase().startsWith(isEn ? "en" : "hi"));
      if (voice) utter.voice = voice;

      utter.onstart = () => {
        ENGINE.speaking = true;
      };
      utter.onend = () => {
        ENGINE.speaking = false;
        if (typeof onDone === "function") onDone();
      };
      utter.onerror = () => {
        ENGINE.speaking = false;
        if (typeof onDone === "function") onDone();
      };

      window.speechSynthesis.speak(utter);
    } catch (_) {
      ENGINE.speaking = false;
      if (typeof onDone === "function") onDone();
    }
  }

  function greetWithSavedName(extraHi = "", extraEn = "") {
    const name = getSavedUserName();
    if (name) {
      speakNow(
        tr(
          `हाय ${name}। ${extraHi || "मैं आपको देख पा रही हूँ और सुन पा रही हूँ। बताइए मैं आपके आगे क्या मदद कर सकती हूँ?"}`,
          `Hi ${name}. ${extraEn || "I can see you and hear you. Tell me, how can I help you further?"}`
        ),
        { force: true }
      );
      return true;
    }
    return false;
  }

  function speakCreatorIntro() {
    if (ENGINE.speaking) return;
    speakNow(
      tr(
        "क्रिएटेड और डिजाइंड बाय ध्रुव यादव, इंडिविजुअल इनोवेटर।",
        "Created and designed by Dhruv Yadav, Individual Innovator."
      ),
      { force: false }
    );
  }

  function speakNoApi() {
    speakNow(
      tr(
        "मैं आपकी हर बात का जवाब नहीं दे सकती क्योंकि मेरे में एपीआई उपलब्ध नहीं है। लेकिन आप यहाँ से क्लिक करके आराम से काम कर सकते हैं।",
        "I cannot answer every question because API is not available in me. However, you can click here and easily do your work."
      ),
      { force: true }
    );
  }

  function getLabelForElement(el) {
    if (!el) return "";
    const heading = el.matches?.(".screen") ? el.querySelector("h1, h2, h3") : null;
    const raw =
      heading?.textContent ||
      el.innerText ||
      el.textContent ||
      el.getAttribute?.("aria-label") ||
      el.title ||
      "";
    return raw.replace(/\s+/g, " ").trim().slice(0, 70);
  }

  function announceOpenedItem(target) {
    const label = getLabelForElement(target);
    if (!label) return;

    const name = getSavedUserName();
    const prefixHi = name ? `हाय ${name}, ` : "";
    const prefixEn = name ? `Hi ${name}, ` : "";

    if (/अलार्म|रिमाइंडर|alarm|reminder/i.test(label)) {
      speakNow(
        tr(
          `${prefixHi}यह अलार्म वाला ऑप्शन खुल गया है।`,
          `${prefixEn}This alarm option has opened.`
        ),
        { force: true }
      );
      return;
    }

    speakNow(
      tr(
        `${prefixHi}${label} वाला ऑप्शन खुल गया है।`,
        `${prefixEn}${label} option has opened.`
      ),
      { force: true }
    );
  }

  function bindInteractions() {
    // Capture-phase pointerdown so every open/click speaks reliably
    document.addEventListener("pointerdown", (event) => {
      markActive();
      const target = event.target;
      if (!target) return;

      if (!ENGINE.welcomed) {
        ENGINE.welcomed = true;
        ENGINE.lastNameAnnounced = Date.now();
        if (!greetWithSavedName()) {
          speakNow(
            tr(
              "हाय, मैं आपको देख पा रही हूँ और सुन पा रही हूँ। बताइए मैं आपके आगे क्या मदद कर सकती हूँ?",
              "Hi, I can see you and hear you. Tell me, how can I help you further?"
            ),
            { force: true }
          );
        }
        return;
      }

      const navBtn = target.closest(".nav button[data-screen]");
      if (navBtn) {
        const screenId = navBtn.getAttribute("data-screen");
        setTimeout(() => {
          const screenEl = document.getElementById(screenId) || navBtn;
          announceOpenedItem(screenEl);
        }, 90);
        return;
      }

      const interactive = target.closest("button, [role='button'], .card.click, .sb-holo-chip, select, a");
      if (interactive) {
        setTimeout(() => announceOpenedItem(interactive), 70);
      }
    }, { capture: true, passive: true });

    // Watch screen class changes so any screen opened by JS also speaks
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "attributes" && m.attributeName === "class") {
          const el = m.target;
          if (el && el.classList && el.classList.contains("screen") && el.classList.contains("active")) {
            markActive();
            announceOpenedItem(el);
          }
        }
      }
    });

    document.querySelectorAll(".screen").forEach((scr) => {
      observer.observe(scr, { attributes: true, attributeFilter: ["class"] });
    });

    // When user sends a message (Enter or submit)
    document.addEventListener("keydown", (event) => {
      markActive();
      if (event.key === "Enter") {
        const active = document.activeElement;
        if (active && (active.id === "chatInput" || active.id === "sb-ai-input")) {
          setTimeout(() => speakNoApi(), 140);
        }
      }
    }, { capture: true });

    // Save/detect name changes on input/change
    document.addEventListener("change", (event) => {
      markActive();
      const t = event.target;
      if (!t) return;
      if (t.id === "language") {
        speakNow(
          t.value === "en"
            ? "Language changed to English."
            : "भाषा हिंदी में बदल दी गई है।",
          { force: true }
        );
        return;
      }
      if (/name/i.test(t.id || t.name || "") && t.value && t.value.trim()) {
        try {
          localStorage.setItem("sb_saved_user_name", t.value.trim());
        } catch (_) {}
        speakNow(
          tr(
            `हाय ${t.value.trim()}, आपका नाम सेव कर लिया गया है।`,
            `Hi ${t.value.trim()}, your name has been saved.`
          ),
          { force: true }
        );
      }
    }, { capture: true });
  }

  function setupMicRelation() {return; // Disable automatic microphone listening
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec || ENGINE.recognition) return;

    try {
      const rec = new SpeechRec();
      rec.lang = getLang() === "en" ? "en-IN" : "hi-IN";
      rec.continuous = true;
      rec.interimResults = false;

      rec.onresult = () => {
        markActive();
        speakNoApi();
      };

      rec.onerror = () => {
        ENGINE.micActive = false;
      };

      rec.onend = () => {
        ENGINE.micActive = false;
        if (document.visibilityState === "visible") {
          setTimeout(() => {
            try {
              rec.lang = getLang() === "en" ? "en-IN" : "hi-IN";
              rec.start();
              ENGINE.micActive = true;
            } catch (_) {}
          }, 800);
        }
      };

      ENGINE.recognition = rec;
      rec.start();
      ENGINE.micActive = true;
    } catch (_) {}
  }

  function setupTimers() {
    // Periodic saved-name reminder (every ~5 minutes if name is saved)
    setInterval(() => {
      const now = Date.now();
      if (now - ENGINE.lastNameAnnounced >= 5 * 60 * 1000) {
        const name = getSavedUserName();
        if (name && !ENGINE.speaking) {
          ENGINE.lastNameAnnounced = now;
          greetWithSavedName();
        }
      }
    }, 30000);

    // When standing quiet / idle for 12+ seconds and not speaking, introduce creator
    setInterval(() => {
      const now = Date.now();
      const idleFor = now - ENGINE.lastActivity;
      const sinceLastIntro = now - ENGINE.lastIdleIntro;

      if (!ENGINE.speaking && idleFor >= 12000 && sinceLastIntro >= 45000) {
        ENGINE.lastIdleIntro = now;
        speakCreatorIntro();
      }
    }, 3000);
  }

  function init() {
    if ("speechSynthesis" in window && typeof window.speechSynthesis.getVoices === "function") {
      window.speechSynthesis.getVoices();
    }
    bindInteractions();
    setupMicRelation();
    setupTimers();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
/* ============================================================
   SHRAMBODH // BILINGUAL SCHEMES & ELIGIBILITY ENGINE (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  const SCHEMES_DATA = [
    {
      id: "eshram",
      titleHi: "ई-श्रम पोर्टल (e-Shram)",
      titleEn: "e-Shram Portal",
      benefitHi: "असंगठित श्रमिकों का राष्ट्रीय पंजीकरण (UAN) व सामाजिक सुरक्षा योजनाओं तक एकीकृत पहुँच।",
      benefitEn: "National database (UAN) for unorganized workers and unified access to welfare schemes.",
      criteriaHi: "उम्र 16–59 वर्ष (सामान्य पंजीकरण संदर्भ), असंगठित क्षेत्र का कामगार, आधार व बैंक खाता।",
      criteriaEn: "Age 16–59 (general registration reference), unorganized worker, Aadhaar & bank account.",
      check(input) {
        return input.pf === "no" && input.age >= 16 && input.age <= 59;
      }
    },
    {
      id: "pmsym",
      titleHi: "पीएम श्रम योगी मान-धन (PM-SYM)",
      titleEn: "PM Shram Yogi Maan-Dhan (PM-SYM)",
      benefitHi: "60 वर्ष के बाद ₹3,000 मासिक पेंशन (प्रवेश आयु के अनुसार मासिक अंशदान व केंद्र का समान अंशदान)।",
      benefitEn: "₹3,000 monthly pension after age 60 (age-based monthly contribution + matching govt share).",
      criteriaHi: "उम्र 18–40 वर्ष, मासिक आय ₹15,000 या कम, असंगठित श्रमिक, EPFO/ESIC/NPS/आयकरदाता नहीं।",
      criteriaEn: "Age 18–40, monthly income ≤ ₹15,000, unorganized worker, not in EPFO/ESIC/NPS/income tax.",
      check(input) {
        return (
          input.pf === "no" &&
          input.age >= 18 &&
          input.age <= 40 &&
          input.income <= 15000
        );
      }
    },
    {
      id: "pmsby",
      titleHi: "प्रधानमंत्री सुरक्षा बीमा योजना (PMSBY)",
      titleEn: "Pradhan Mantri Suraksha Bima Yojana (PMSBY)",
      benefitHi: "दुर्घटना मृत्यु या पूर्ण दिव्यांगता पर ₹2 लाख तथा आंशिक दिव्यांगता पर ₹1 लाख बीमा सुरक्षा।",
      benefitEn: "₹2 lakh cover for accidental death/full disability and ₹1 lakh for partial disability.",
      criteriaHi: "उम्र 18–70 वर्ष, आधार से जुड़ा बचत/जनधन बैंक खाता व ऑटो-डेबिट सहमति।",
      criteriaEn: "Age 18–70, Aadhaar-linked savings/Jan Dhan bank account with auto-debit consent.",
      check(input) {
        return input.age >= 18 && input.age <= 70;
      }
    },
    {
      id: "pmjjby",
      titleHi: "प्रधानमंत्री जीवन ज्योति बीमा योजना (PMJJBY)",
      titleEn: "Pradhan Mantri Jeevan Jyoti Bima Yojana (PMJJBY)",
      benefitHi: "जीवन बीमा सुरक्षा योजना (नवीनीकरण योग्य वार्षिक कवर, बैंक ऑटो-डेबिट के माध्यम से)।",
      benefitEn: "Term life insurance protection (renewable annual cover via bank auto-debit).",
      criteriaHi: "उम्र 18–50 वर्ष तथा आधार-लिंक्ड बैंक खाता।",
      criteriaEn: "Age 18–50 and Aadhaar-linked bank account.",
      check(input) {
        return input.age >= 18 && input.age <= 50;
      }
    },
    {
      id: "category_welfare",
      titleHi: "वर्ग व क्षेत्र आधारित कल्याण योजनाएं (ग्रामीण / शहरी)",
      titleEn: "Category & Area Welfare Schemes (Rural / Urban)",
      benefitHi: "आवास, राशन/खाद्य सुरक्षा, स्वास्थ्य (AB-PMJAY), लघु व्यवसाय/किसान/सफाई वर्ग के लिए निर्धारित लाभ।",
      benefitEn: "Housing, food security/ration, health (AB-PMJAY), or specific benefits for vendors/farmers/sanitation.",
      criteriaHi: "ग्रामीण/शहरी स्थिति, आय/भूमि/टर्नओवर/वर्ग मापदंड व आधिकारिक दस्तावेज़ सत्यापन के अनुसार।",
      criteriaEn: "Depends on rural/urban status, income/land/turnover/category rules & official verification.",
      check(input) {
        return input.age >= 18;
      }
    }
  ];

  let currentLang = "hi";

  function syncLangFromApp() {
    try {
      if (typeof window.ShramBodh?.getLanguage === "function") {
        currentLang = window.ShramBodh.getLanguage() === "en" ? "en" : "hi";
        return;
      }
      const sel = document.getElementById("language");
      if (sel && sel.value) {
        currentLang = sel.value === "en" ? "en" : "hi";
      }
    } catch (_) {}
  }

  function speakHint(hiText, enText) {
    try {
      if (!("speechSynthesis" in window)) return;
      const text = currentLang === "en" ? enText : hiText;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = currentLang === "en" ? "en-IN" : "hi-IN";
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function getFormValues() {
    const age = Number(document.getElementById("sbEligAge")?.value || 30);
    const income = Number(document.getElementById("sbEligIncome")?.value || 10000);
    const area = document.getElementById("sbEligArea")?.value || "rural";
    const category = document.getElementById("sbEligCategory")?.value || "unorganized";
    const pf = document.getElementById("sbEligPf")?.value || "no";
    return { age, income, area, category, pf };
  }

  function applyLabels() {
    const isEn = currentLang === "en";
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText("sbSchemesGlassBtn", isEn ? "✦ Schemes & Eligibility" : "✦ योजनाएं व पात्रता");
    setText(
      "sbSchemesTitle",
      isEn
        ? "Government Schemes & Eligibility Check (Offline Rules)"
        : "सरकारी योजनाएं व पात्रता जांच (ऑफलाइन नियम)"
    );
    setText(
      "sbSchemesSubtitle",
      isEn
        ? "Select your details and check possible eligibility locally. Verify on official portals."
        : "अपना विवरण चुनें और स्थानीय नियमों के अनुसार संभावित पात्रता जांचें। आधिकारिक पोर्टल से पुष्टि करें।"
    );
    setText("lblAge", isEn ? "Age (Years)" : "उम्र (वर्ष)");
    setText("lblIncome", isEn ? "Monthly Income (₹)" : "मासिक आय (₹)");
    setText("lblArea", isEn ? "Area" : "क्षेत्र");
    setText("lblCategory", isEn ? "Category / Work" : "वर्ग / कार्य क्षेत्र");
    setText("lblPfStatus", isEn ? "EPFO / ESIC / Tax" : "EPFO / ESIC / आयकरदाता");
    setText("sbCheckEligibilityBtn", isEn ? "Check Eligibility" : "पात्रता जांचें");
  }

  function renderSchemes(runCheck = false) {
    const listEl = document.getElementById("sbSchemesList");
    if (!listEl) return;

    const isEn = currentLang === "en";
    const input = getFormValues();
    let eligibleCount = 0;

    listEl.innerHTML = SCHEMES_DATA.map((sc) => {
      const ok = sc.check(input);
      if (ok) eligibleCount += 1;

      const badgeClass = ok ? "ok" : "check";
      const badgeText = !runCheck
        ? (isEn ? "Info Available" : "जानकारी उपलब्ध")
        : ok
          ? (isEn ? "Likely Eligible (Check Rules)" : "संभावित पात्र (नियम जांचें)")
          : (isEn ? "Criteria Not Met / Verify" : "मापदंड पूर्ण नहीं / पुष्टि करें");

      return `
        <article class="sb-scheme-item">
          <span class="sb-scheme-badge ${badgeClass}">${badgeText}</span>
          <h4>${isEn ? sc.titleEn : sc.titleHi}</h4>
          <p><strong>${isEn ? "Benefit:" : "लाभ:"}</strong> ${isEn ? sc.benefitEn : sc.benefitHi}</p>
          <p><strong>${isEn ? "Eligibility:" : "पात्रता:"}</strong> ${isEn ? sc.criteriaEn : sc.criteriaHi}</p>
        </article>
      `;
    }).join("");

    if (runCheck) {
      speakHint(
        `${eligibleCount} योजनाओं के लिए संभावित पात्रता स्थिति दिख रही है।`,
        `Showing possible eligibility status for ${eligibleCount} schemes.`
      );
    }
  }

  function openPanel() {
    syncLangFromApp();
    applyLabels();
    renderSchemes(false);
    const panel = document.getElementById("sbSchemesGlassPanel");
    if (panel) panel.style.display = "grid";
    speakHint(
      "योजनाएं और पात्रता जांच सेक्शन खुल गया है।",
      "Schemes and eligibility check section has opened."
    );
  }

  function closePanel() {
    const panel = document.getElementById("sbSchemesGlassPanel");
    if (panel) panel.style.display = "none";
  }

  function initSchemesModule() {
    syncLangFromApp();
    applyLabels();
    renderSchemes(false);

    document.getElementById("sbSchemesGlassBtn")?.addEventListener("click", openPanel);
    document.getElementById("sbSchemesCloseBtn")?.addEventListener("click", closePanel);
    document.getElementById("sbSchemesLangToggle")?.addEventListener("click", () => {
      currentLang = currentLang === "hi" ? "en" : "hi";
      applyLabels();
      renderSchemes(true);
    });
    document.getElementById("sbCheckEligibilityBtn")?.addEventListener("click", () => {
      renderSchemes(true);
    });

    document.getElementById("language")?.addEventListener("change", () => {
      syncLangFromApp();
      applyLabels();
      renderSchemes(false);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSchemesModule, { once: true });
  } else {
    initSchemesModule();
  }
})();
/* ============================================================
   SHRAMBODH // SKILL JOB SEARCH & ELIGIBILITY MODULE (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  const JOB_CATALOG = [
    {
      id: "mason_helper",
      sector: "construction",
      titleHi: "राजमिस्त्री व निर्माण सहायक (Mason & Site Helper)",
      titleEn: "Mason & Construction Helper",
      payHi: "₹500 – ₹850 / दिन (स्थानीय नियम अनुसार)",
      payEn: "₹500 – ₹850 / day (as per local terms)",
      minAge: 18,
      maxAge: 60,
      maxMonthlyNeed: 24000,
      descHi: "भवन निर्माण, चिनाई, प्लास्टर और साइट कार्य के लिए कौशल व शारीरिक फिटनेस के आधार पर स्थानीय कार्य मिलान।",
      descEn: "Local work matching for masonry, plastering, and construction sites based on skill and fitness."
    },
    {
      id: "elec_plumb_tech",
      sector: "technical",
      titleHi: "इलेक्ट्रीशियन / प्लंबर / कारपेंटर / पेंटर",
      titleEn: "Electrician / Plumber / Carpenter / Painter",
      payHi: "₹600 – ₹1,100 / दिन या कार्य-आधारित",
      payEn: "₹600 – ₹1,100 / day or task-based",
      minAge: 18,
      maxAge: 62,
      maxMonthlyNeed: 32000,
      descHi: "घरेलू व कमर्शियल मरम्मत, वायरिंग, प्लंबिंग, फर्नीचर और पेंटिंग के लिए तकनीकी कौशल मिलान।",
      descEn: "Technical skill matching for wiring, plumbing, carpentry, and painting in homes/sites."
    },
    {
      id: "teacher_tutor",
      sector: "teaching",
      titleHi: "शिक्षक / टीचर / होम ट्यूटर (Teacher & Tutor)",
      titleEn: "Teacher / School Staff / Home Tutor",
      payHi: "₹8,000 – ₹22,000 / माह (विषय व स्तर अनुसार)",
      payEn: "₹8,000 – ₹22,000 / month (by subject & level)",
      minAge: 21,
      maxAge: 65,
      maxMonthlyNeed: 35000,
      descHi: "प्राथमिक/माध्यमिक कक्षाओं, विषय मार्गदर्शन या ट्यूशन के लिए शिक्षण कौशल व अनुभव के अनुसार खोज।",
      descEn: "Search by teaching skills and experience for primary/secondary classes or subject tutoring."
    },
    {
      id: "delivery_logistics",
      sector: "delivery",
      titleHi: "डिलीवरी पार्टनर / वेयरहाउस व ड्राइवर",
      titleEn: "Delivery Partner / Warehouse & Driver",
      payHi: "₹12,000 – ₹24,000 / माह (मार्ग व शिफ्ट अनुसार)",
      payEn: "₹12,000 – ₹24,000 / month (by route & shift)",
      minAge: 18,
      maxAge: 55,
      maxMonthlyNeed: 28000,
      descHi: "स्थानीय डिलीवरी, वेयरहाउस पैकिंग/लोडिंग और वैध लाइसेंस (ड्राइविंग के लिए) के आधार पर मिलान।",
      descEn: "Matching for local delivery, warehouse handling, and driving (valid license where required)."
    },
    {
      id: "domestic_care",
      sector: "domestic",
      titleHi: "घरेलू सहायक / केयरटेकर / सफ़ाई कर्मी",
      titleEn: "Domestic Helper / Caretaker / Sanitation",
      payHi: "₹7,000 – ₹16,000 / माह या दैनिक दर",
      payEn: "₹7,000 – ₹16,000 / month or daily rate",
      minAge: 18,
      maxAge: 62,
      maxMonthlyNeed: 22000,
      descHi: "घर की देखभाल, बुजुर्ग/सहायता कार्य और सफ़ाई सेवाओं के लिए क्षेत्र व समय के अनुसार विकल्प।",
      descEn: "Options by area and timing for household support, caregiving, and cleaning services."
    }
  ];

  let jobLang = "hi";

  function detectAppLang() {
    try {
      if (typeof window.ShramBodh?.getLanguage === "function") {
        jobLang = window.ShramBodh.getLanguage() === "en" ? "en" : "hi";
        return;
      }
      const sel = document.getElementById("language");
      if (sel && sel.value) {
        jobLang = sel.value === "en" ? "en" : "hi";
      }
    } catch (_) {}
  }

  function speakJobNote(hi, en) {
    try {
      if (!("speechSynthesis" in window)) return;
      const msg = jobLang === "en" ? en : hi;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(msg);
      u.lang = jobLang === "en" ? "en-IN" : "hi-IN";
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function applyJobLabels() {
    const isEn = jobLang === "en";
    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    setText("sbJobEdgeBtn", isEn ? "💼 Jobs & Skills" : "💼 जॉब व कौशल खोज");
    setText(
      "sbJobTitle",
      isEn
        ? "Skill-Based Job Search & Eligibility Check (Offline)"
        : "कौशल आधारित जॉब खोज व पात्रता जांच (ऑफलाइन)"
    );
    setText(
      "sbJobSub",
      isEn
        ? "Select your skill (construction, technical, teaching, delivery, domestic), age, and income to check matching roles and eligibility."
        : "अपना कौशल (निर्माण, तकनीकी, शिक्षक, डिलीवरी, घरेलू आदि), उम्र और आय चुनकर उपयुक्त काम व पात्रता देखें।"
    );
    setText("lblJobSkill", isEn ? "Select Skill / Sector" : "कौशल / क्षेत्र चुनें");
    setText("lblJobCity", isEn ? "City / Area" : "शहर / क्षेत्र");
    setText("lblJobAge", isEn ? "Age (Years)" : "उम्र (वर्ष)");
    setText("lblJobIncome", isEn ? "Expected Monthly Income (₹)" : "अपेक्षित मासिक आय (₹)");
    setText("sbJobSearchBtn", isEn ? "Search Jobs & Check Eligibility" : "जॉब व पात्रता जांचें");
  }

  function runJobAndEligibilitySearch() {
    const isEn = jobLang === "en";
    const skill = document.getElementById("sbJobSkillSelect")?.value || "all";
    const city = (document.getElementById("sbJobCityInput")?.value || "").trim() || (isEn ? "Your Area" : "आपका क्षेत्र");
    const age = Number(document.getElementById("sbJobAgeInput")?.value || 28);
    const income = Number(document.getElementById("sbJobIncomeInput")?.value || 14000);

    const matched = JOB_CATALOG.filter((item) => skill === "all" || item.sector === skill);
    const summaryEl = document.getElementById("sbJobMatchSummary");
    const gridEl = document.getElementById("sbJobResultsGrid");
    if (!summaryEl || !gridEl) return;

    let eligibleCount = 0;

    gridEl.innerHTML = matched.map((job) => {
      const ageOk = age >= job.minAge && age <= job.maxAge;
      const incomeOk = income <= job.maxMonthlyNeed;
      const isEligible = ageOk && incomeOk;
      if (isEligible) eligibleCount += 1;

      const eligLabel = isEligible
        ? (isEn ? "✓ Eligible by Age & Pay Criteria" : "✓ उम्र व आय मापदंड के अनुसार पात्र")
        : (isEn ? "△ Check Age / Pay Criteria" : "△ उम्र या आय मापदंड जांचें");

      return `
        <article class="sb-job-card">
          <span class="sb-job-tag">${city}</span>
          <h4>${isEn ? job.titleEn : job.titleHi}</h4>
          <p><strong>${isEn ? "Pay:" : "अनुमानित आय:"}</strong> ${isEn ? job.payEn : job.payHi}</p>
          <p><strong>${isEn ? "Age Range:" : "आयु सीमा:"}</strong> ${job.minAge}–${job.maxAge} ${isEn ? "yrs" : "वर्ष"}</p>
          <p>${isEn ? job.descEn : job.descHi}</p>
          <p class="${isEligible ? "sb-job-elig-ok" : "sb-job-elig-warn"}">${eligLabel}</p>
        </article>
      `;
    }).join("");

    summaryEl.textContent = isEn
      ? `Area: ${city} | Matching Roles: ${matched.length} | Eligible by entered age/pay criteria: ${eligibleCount} (Offline sample guide; verify live listings separately).`
      : `क्षेत्र: ${city} | मिली भूमिकाएं: ${matched.length} | दर्ज उम्र/आय मापदंड के अनुसार पात्र: ${eligibleCount} (ऑफलाइन मार्गदर्शिका; वास्तविक रिक्तियों की अलग पुष्टि करें)।`;

    speakJobNote(
      `${city} के लिए ${matched.length} कार्य भूमिकाएं मिलीं, जिनमें ${eligibleCount} पात्रता मापदंड के अनुसार उपयुक्त हैं।`,
      `Found ${matched.length} roles for ${city}, with ${eligibleCount} matching your eligibility criteria.`
    );
  }

  function openJobPanel() {
    detectAppLang();
    applyJobLabels();
    runJobAndEligibilitySearch();
    const panel = document.getElementById("sbJobEdgePanel");
    if (panel) panel.style.display = "grid";
    speakJobNote(
      "जॉब और कौशल खोज पैनल खुल गया है।",
      "Job and skill search panel has opened."
    );
  }

  function closeJobPanel() {
    const panel = document.getElementById("sbJobEdgePanel");
    if (panel) panel.style.display = "none";
  }

  function initJobModule() {
    detectAppLang();
    applyJobLabels();
    runJobAndEligibilitySearch();

    document.getElementById("sbJobEdgeBtn")?.addEventListener("click", openJobPanel);
    document.getElementById("sbJobCloseBtn")?.addEventListener("click", closeJobPanel);
    document.getElementById("sbJobLangBtn")?.addEventListener("click", () => {
      jobLang = jobLang === "hi" ? "en" : "hi";
      applyJobLabels();
      runJobAndEligibilitySearch();
    });
    document.getElementById("sbJobSearchBtn")?.addEventListener("click", runJobAndEligibilitySearch);
    document.getElementById("sbJobSkillSelect")?.addEventListener("change", runJobAndEligibilitySearch);

    document.getElementById("language")?.addEventListener("change", () => {
      detectAppLang();
      applyJobLabels();
      runJobAndEligibilitySearch();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initJobModule, { once: true });
  } else {
    initJobModule();
  }
})();
/* ============================================================
   SHRAMBODH // MOVE JOBS & SKILLS BUTTON INTO SCROLLABLE SIDEBAR (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  function placeJobButtonInScrollMenu() {
    const btn = document.getElementById("sbJobEdgeBtn");
    if (!btn) return;

    const sidebar =
      document.querySelector(".sidebar .nav") ||
      document.querySelector(".sidebar") ||
      document.querySelector("aside nav") ||
      document.querySelector("aside");

    if (!sidebar) return;

    // Place right after Dynamic Feature / before Local Work Mode card if found
    const allItems = Array.from(sidebar.querySelectorAll("button, a, .card, .notice, div"));
    const localCard = allItems.find((el) =>
      /स्थानीय कार्य|local work mode/i.test((el.textContent || "").trim()) &&
      !el.classList.contains("sb-job-edge-trigger")
    );

    btn.classList.add("sb-in-menu-flow");

    if (localCard && localCard.parentNode) {
      localCard.parentNode.insertBefore(btn, localCard);
    } else {
      sidebar.appendChild(btn);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", placeJobButtonInScrollMenu, { once: true });
  } else {
    placeJobButtonInScrollMenu();
  }
})();
/* ============================================================
   SHRAMBODH // ATTACH DIGITAL SCREEN BUTTON TO TOP TASKBAR (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  function moveHoloButtonToTopbar() {
    const btn = document.getElementById("sbHoloTriggerBtn") || document.querySelector(".sb-holo-launcher");
    if (!btn) return;

    const topbar =
      document.querySelector(".topbar") ||
      document.querySelector("header") ||
      document.querySelector(".top-bar");

    btn.classList.add("sb-in-topbar");

    if (topbar && !topbar.contains(btn)) {
      topbar.appendChild(btn);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", moveHoloButtonToTopbar, { once: true });
  } else {
    moveHoloButtonToTopbar();
  }
})();
/* ============================================================
   SHRAMBODH // EXPLICIT-ONLY DIGITAL SCREEN BUTTON & POSITION LOCK
   ============================================================ */

(() => {
  "use strict";

  function lockHoloButtonExplicit() {
    const btn = document.getElementById("sbHoloTriggerBtn") || document.querySelector(".sb-holo-launcher");
    const stage = document.getElementById("sb-touch-holo-stage");
    if (!btn) return;

    // Keep button in fixed topbar gap and never auto-reparent into right icon cluster
    btn.classList.add("sb-in-topbar");

    // Clone to strip any earlier background pointerdown/click auto-open listeners
    const cleanBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(cleanBtn, btn);

    cleanBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (stage) {
        stage.style.display = "grid";
        stage.classList.add("sb-manual-open");
      }
    });

    if (stage) {
      stage.querySelectorAll("[data-sb-holo-close]").forEach((closeEl) => {
        closeEl.addEventListener("click", (e) => {
          e.stopPropagation();
          stage.classList.remove("sb-manual-open");
          stage.style.display = "none";
        });
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", lockHoloButtonExplicit, { once: true });
  } else {
    lockHoloButtonExplicit();
  }
})();
/* ============================================================
   SHRAMBODH // ALL-INDIA MAP & SURVEY STORAGE MODULE (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  const STORAGE_KEY = "sb_all_india_map_surveys_v1";

  const INDIA_ZONES = [
    { zoneHi: "मध्य प्रदेश — इंदौर", zoneEn: "Madhya Pradesh — Indore", coords: "22.7196° N, 75.8577° E" },
    { zoneHi: "उत्तर प्रदेश — लखनऊ", zoneEn: "Uttar Pradesh — Lucknow", coords: "26.8467° N, 80.9462° E" },
    { zoneHi: "दिल्ली — एनसीआर", zoneEn: "Delhi — NCR", coords: "28.6139° N, 77.2090° E" },
    { zoneHi: "महाराष्ट्र — मुंबई", zoneEn: "Maharashtra — Mumbai", coords: "19.0760° N, 72.8777° E" },
    { zoneHi: "राजस्थान — जयपुर", zoneEn: "Rajasthan — Jaipur", coords: "26.9124° N, 75.7873° E" },
    { zoneHi: "गुजरात — अहमदाबाद", zoneEn: "Gujarat — Ahmedabad", coords: "23.0225° N, 72.5714° E" },
    { zoneHi: "बिहार — पटना", zoneEn: "Bihar — Patna", coords: "25.5941° N, 85.1376° E" },
    { zoneHi: "कर्नाटक — बेंगलुरु", zoneEn: "Karnataka — Bengaluru", coords: "12.9716° N, 77.5946° E" }
  ];

  let mapLang = "hi";
  let selectedZoneIndex = 0;

  function syncMapLang() {
    try {
      if (typeof window.ShramBodh?.getLanguage === "function") {
        mapLang = window.ShramBodh.getLanguage() === "en" ? "en" : "hi";
        return;
      }
      const sel = document.getElementById("language");
      if (sel && sel.value) {
        mapLang = sel.value === "en" ? "en" : "hi";
      }
    } catch (_) {}
  }

  function speakMap(hi, en) {
    try {
      if (!("speechSynthesis" in window)) return;
      const msg = mapLang === "en" ? en : hi;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(msg);
      u.lang = mapLang === "en" ? "en-IN" : "hi-IN";
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function readSurveys() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function writeSurveys(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function positionMapBtnInSidebar() {
    const btn = document.getElementById("sbMapEdgeBtn");
    if (!btn) return;
    btn.classList.add("sb-in-menu-flow");

    const sidebar =
      document.querySelector(".sidebar .nav") ||
      document.querySelector(".sidebar") ||
      document.querySelector("aside nav") ||
      document.querySelector("aside");
    if (!sidebar) return;

    const localCard = Array.from(sidebar.querySelectorAll("button, a, .card, .notice, div")).find((el) =>
      /स्थानीय कार्य|local work mode/i.test((el.textContent || "").trim()) &&
      !el.classList.contains("sb-map-edge-trigger") &&
      !el.classList.contains("sb-job-edge-trigger")
    );

    if (localCard && localCard.parentNode) {
      localCard.parentNode.insertBefore(btn, localCard);
    } else {
      sidebar.appendChild(btn);
    }
  }

  function applyMapTexts() {
    const isEn = mapLang === "en";
    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    setText("sbMapEdgeBtn", isEn ? "🗺️ Map & Survey" : "🗺️ मैप व सर्वेक्षण");
    setText(
      "sbMapTitle",
      isEn
        ? "All-India Work Map & Field Survey (Offline)"
        : "ऑल-इंडिया कार्य मैप व नया सर्वेक्षण (ऑफलाइन)"
    );
    setText(
      "sbMapSub",
      isEn
        ? "Pin a region, save labor/vendor/driver/teacher school visit records locally, and review entries."
        : "क्षेत्र पिन करें, लेबर/ठेला/ड्राइवर/शिक्षक स्कूल रिकॉर्ड स्थानीय रूप से सेव करें और देखें।"
    );
    setText("lblMapRole", isEn ? "Role / Sector" : "भूमिका / क्षेत्र");
    setText("lblMapPlace", isEn ? "Place / School / Route Name" : "स्थान / स्कूल / मार्ग का नाम");
    setText("lblMapNote", isEn ? "Work Details / Survey Note" : "कार्य विवरण / सर्वेक्षण नोट");
    setText("sbMapSaveSurveyBtn", isEn ? "Save Survey / Location" : "सर्वेक्षण / स्थान सेव करें");

    const z = INDIA_ZONES[selectedZoneIndex] || INDIA_ZONES[0];
    setText(
      "sbMapCoords",
      isEn
        ? `Selected Zone: ${z.zoneEn} (${z.coords})`
        : `चयनित क्षेत्र: ${z.zoneHi} (${z.coords})`
    );
  }

  function renderMapGrid() {
    const grid = document.getElementById("sbAllIndiaGrid");
    if (!grid) return;
    const isEn = mapLang === "en";

    grid.innerHTML = INDIA_ZONES.map((z, idx) => {
      const active = idx === selectedZoneIndex ? "is-pinned" : "";
      const label = isEn ? z.zoneEn : z.zoneHi;
      return `
        <button type="button" class="sb-map-cell ${active}" data-zone-idx="${idx}">
          <span>📍 ${label}</span>
        </button>
      `;
    }).join("");

    grid.querySelectorAll(".sb-map-cell").forEach((cell) => {
      cell.addEventListener("click", () => {
        selectedZoneIndex = Number(cell.getAttribute("data-zone-idx") || 0);
        renderMapGrid();
        applyMapTexts();
        const z = INDIA_ZONES[selectedZoneIndex];
        speakMap(
          `${z.zoneHi} मैप पिन चुना गया है।`,
          `${z.zoneEn} map pin selected.`
        );
      });
    });
  }

  function renderSavedSurveys() {
    const listEl = document.getElementById("sbMapSavedList");
    if (!listEl) return;
    const isEn = mapLang === "en";
    const items = readSurveys();

    if (!items.length) {
      listEl.innerHTML = `<div class="sb-map-record">${
        isEn ? "No survey records saved yet." : "अभी कोई सर्वेक्षण/स्थान रिकॉर्ड सेव नहीं है।"
      }</div>`;
      return;
    }

    listEl.innerHTML = items.slice().reverse().map((row) => `
      <article class="sb-map-record">
        <strong>${row.roleLabel}</strong>
        <p>${isEn ? "Zone:" : "क्षेत्र:"} ${row.zoneLabel}</p>
        <p>${isEn ? "Place:" : "स्थान:"} ${row.place || "-"}</p>
        <p>${isEn ? "Note:" : "विवरण:"} ${row.note || "-"}</p>
      </article>
    `).join("");
  }

  function saveCurrentSurvey() {
    const isEn = mapLang === "en";
    const roleSelect = document.getElementById("sbMapRoleSelect");
    const placeInput = document.getElementById("sbMapPlaceInput");
    const noteInput = document.getElementById("sbMapNoteInput");
    const z = INDIA_ZONES[selectedZoneIndex] || INDIA_ZONES[0];

    const roleLabel = roleSelect?.options?.[roleSelect.selectedIndex]?.text || roleSelect?.value || "Work";
    const place = (placeInput?.value || "").trim() || (isEn ? "Pinned Location" : "पिन किया गया स्थान");
    const note = (noteInput?.value || "").trim() || (isEn ? "Field survey entry" : "क्षेत्र सर्वेक्षण प्रविष्टि");

    const list = readSurveys();
    list.push({
      zoneLabel: isEn ? z.zoneEn : z.zoneHi,
      roleLabel,
      place,
      note,
      savedAt: new Date().toISOString()
    });
    writeSurveys(list);

    if (noteInput) noteInput.value = "";
    renderSavedSurveys();
    speakMap(
      `${place} के लिए सर्वेक्षण रिकॉर्ड सेव कर दिया गया है।`,
      `Survey record saved for ${place}.`
    );
  }

  function initMapModule() {
    syncMapLang();
    positionMapBtnInSidebar();
    applyMapTexts();
    renderMapGrid();
    renderSavedSurveys();

    document.getElementById("sbMapEdgeBtn")?.addEventListener("click", () => {
      syncMapLang();
      applyMapTexts();
      renderMapGrid();
      renderSavedSurveys();
      const panel = document.getElementById("sbMapEdgePanel");
      if (panel) panel.style.display = "grid";
      speakMap(
        "ऑल-इंडिया मैप और सर्वेक्षण सेक्शन खुल गया है।",
        "All-India map and survey section has opened."
      );
    });

    document.getElementById("sbMapCloseBtn")?.addEventListener("click", () => {
      const panel = document.getElementById("sbMapEdgePanel");
      if (panel) panel.style.display = "none";
    });

    document.getElementById("sbMapLangBtn")?.addEventListener("click", () => {
      mapLang = mapLang === "hi" ? "en" : "hi";
      applyMapTexts();
      renderMapGrid();
      renderSavedSurveys();
    });

    document.getElementById("sbMapSaveSurveyBtn")?.addEventListener("click", saveCurrentSurvey);

    document.getElementById("language")?.addEventListener("change", () => {
      syncMapLang();
      applyMapTexts();
      renderMapGrid();
      renderSavedSurveys();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMapModule, { once: true });
  } else {
    initMapModule();
  }
})();
/* ============================================================
   SHRAMBODH // LEAFLET OSM + GPS + SURVEY SYNC (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  const MAP_SURVEY_KEY = "sb_all_india_map_surveys_v1";
  let leafletInstance = null;
  let activeMarker = null;
  let pinnedLat = 22.7196;
  let pinnedLng = 75.8577;

  function getLang() {
    try {
      const sel = document.getElementById("language");
      if (sel && sel.value === "en") return "en";
    } catch (_) {}
    return "hi";
  }

  function updateCoordsAndPlace(lat, lng, customPlaceName) {
    pinnedLat = Number(lat.toFixed(5));
    pinnedLng = Number(lng.toFixed(5));

    const isEn = getLang() === "en";
    const coordsEl = document.getElementById("sbMapCoords");
    const placeInput = document.getElementById("sbMapPlaceInput");

    if (coordsEl) {
      coordsEl.textContent = isEn
        ? `Pinned Coordinates: ${pinnedLat}° N, ${pinnedLng}° E`
        : `पिन की गई लोकेशन: ${pinnedLat}° N, ${pinnedLng}° E`;
    }

    if (customPlaceName && placeInput) {
      placeInput.value = customPlaceName;
    } else if (placeInput && !placeInput.value.trim()) {
      placeInput.value = isEn
        ? `Pin (${pinnedLat}, ${pinnedLng})`
        : `पिन लोकेशन (${pinnedLat}, ${pinnedLng})`;
    }
  }

  function placeLeafletMarker(lat, lng, popupLabel) {
    if (!leafletInstance || !window.L) return;

    if (!activeMarker) {
      activeMarker = window.L.marker([lat, lng]).addTo(leafletInstance);
    } else {
      activeMarker.setLatLng([lat, lng]);
    }

    activeMarker.bindPopup(popupLabel).openPopup();
    leafletInstance.setView([lat, lng], 15);
  }

  function initLeafletInsidePanel() {
    const mapDiv = document.getElementById("sbLeafletMap");
    if (!mapDiv || !window.L) return;

    if (leafletInstance) {
      setTimeout(() => leafletInstance.invalidateSize(), 120);
      return;
    }

    leafletInstance = window.L.map("sbLeafletMap").setView([pinnedLat, pinnedLng], 15);

    window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(leafletInstance);

    const isEn = getLang() === "en";
    placeLeafletMarker(
      pinnedLat,
      pinnedLng,
      isEn ? "ShramBodh Work Pin<br>Click anywhere on map to move." : "श्रमबोध कार्य पिन<br>बदलने के लिए मैप पर क्लिक करें।"
    );

    leafletInstance.on("click", (e) => {
      const { lat, lng } = e.latlng;
      const askLabel = getLang() === "en"
        ? "Enter place / school / route / stall name for this location:"
        : "इस लोकेशन के लिए स्थान / स्कूल / रूट / ठेला का नाम लिखें:";
      const enteredName = window.prompt(askLabel, document.getElementById("sbMapPlaceInput")?.value || "");
      const finalName = (enteredName || "").trim() || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

      updateCoordsAndPlace(lat, lng, finalName);
      placeLeafletMarker(lat, lng, `<strong>${finalName}</strong><br>${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    });

    setTimeout(() => leafletInstance.invalidateSize(), 150);
  }

  function bindGpsAndButton() {
    const openBtn = document.getElementById("sbMapEdgeBtn");
    if (openBtn && !openBtn.dataset.sbLeafletBound) {
      openBtn.dataset.sbLeafletBound = "true";
      openBtn.addEventListener("click", () => {
        setTimeout(initLeafletInsidePanel, 80);
      });
    }

    const gpsBtn = document.getElementById("sbUseCurrentGpsBtn");
    if (gpsBtn && !gpsBtn.dataset.sbGpsBound) {
      gpsBtn.dataset.sbGpsBound = "true";
      gpsBtn.addEventListener("click", () => {
        const statusEl = document.getElementById("sbLeafletStatus");
        const isEn = getLang() === "en";

        if (!navigator.geolocation) {
          if (statusEl) statusEl.textContent = isEn ? "GPS not supported in this browser." : "इस ब्राउज़र में GPS उपलब्ध नहीं है।";
          return;
        }

        if (statusEl) statusEl.textContent = isEn ? "Fetching location..." : "लोकेशन ली जा रही है...";

        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude } = pos.coords;
            const askLabel = isEn
              ? "Location locked! Enter name for this spot/school/route:"
              : "लोकेशन मिल गई! इस स्थान/स्कूल/रूट का नाम दर्ज करें:";
            const spotName = window.prompt(askLabel, document.getElementById("sbMapPlaceInput")?.value || "");
            const finalName = (spotName || "").trim() || (isEn ? "Current GPS Spot" : "वर्तमान GPS स्थान");

            updateCoordsAndPlace(latitude, longitude, finalName);
            initLeafletInsidePanel();
            placeLeafletMarker(latitude, longitude, `<strong>${finalName}</strong><br>${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);

            if (statusEl) {
              statusEl.textContent = isEn ? `Locked: ${finalName}` : `लोकेशन फिट हुई: ${finalName}`;
            }
          },
          () => {
            if (statusEl) {
              statusEl.textContent = isEn
                ? "Location permission denied or unavailable."
                : "लोकेशन अनुमति नहीं मिली या उपलब्ध नहीं है।";
            }
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      });
    }

    // Sync grid zone clicks with Leaflet view if zone button clicked
    document.addEventListener("click", (e) => {
      const cell = e.target.closest(".sb-map-cell");
      if (!cell || !leafletInstance) return;
      const coordsText = document.getElementById("sbMapCoords")?.textContent || "";
      const match = coordsText.match(/([-+]?\d+\.\d+)\D+([-+]?\d+\.\d+)/);
      if (match) {
        const lat = parseFloat(match[1]);
        const lng = parseFloat(match[2]);
        const label = cell.textContent.trim();
        placeLeafletMarker(lat, lng, `<strong>${label}</strong>`);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindGpsAndButton, { once: true });
  } else {
    bindGpsAndButton();
  }
})();
/* ============================================================
   SHRAMBODH // INDIA MAP + MY LOCATION + SAVED RECORD PIN (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  const MAP_STORAGE_KEY = "sb_all_india_map_surveys_v1";
  let sbMap = null;
  let sbPin = null;

  function langIsEn() {
    try {
      const sel = document.getElementById("language");
      return sel && sel.value === "en";
    } catch (_) {
      return false;
    }
  }

  function setStatus(hiText, enText) {
    const el = document.getElementById("sbLeafletStatus");
    if (el) el.textContent = langIsEn() ? enText : hiText;
  }

  function updateInputsFromCoords(lat, lng, placeName) {
    const rLat = Number(lat.toFixed(5));
    const rLng = Number(lng.toFixed(5));
    const coordsEl = document.getElementById("sbMapCoords");
    const placeEl = document.getElementById("sbMapPlaceInput");

    if (coordsEl) {
      coordsEl.textContent = langIsEn()
        ? `Pinned Location: ${rLat}° N, ${rLng}° E`
        : `पिन की गई लोकेशन: ${rLat}° N, ${rLng}° E`;
    }
    if (placeName && placeEl) {
      placeEl.value = placeName;
    }
  }

  function pinOnMap(lat, lng, zoomLevel, labelHtml) {
    if (!sbMap || !window.L) return;
    if (!sbPin) {
      sbPin = window.L.marker([lat, lng]).addTo(sbMap);
    } else {
      sbPin.setLatLng([lat, lng]);
    }
    sbMap.setView([lat, lng], zoomLevel);
    if (labelHtml) {
      sbPin.bindPopup(labelHtml).openPopup();
    }
    setTimeout(() => sbMap.invalidateSize(), 100);
  }

  function buildOrRefreshIndiaMap() {
    const container = document.getElementById("sbLeafletMap");
    if (!container) return;

    if (!window.L) {
      setStatus(
        "Leaflet लोड नहीं हुआ — इंटरनेट कनेक्शन जांचें।",
        "Leaflet library did not load — check internet connection."
      );
      return;
    }

    if (!sbMap) {
      sbMap = window.L.map("sbLeafletMap", { center: [22.5937, 78.9629], zoom: 5 });

      const osmLayer = window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap"
      });

      const fallbackLayer = window.L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap &copy; CARTO"
      });

      osmLayer.addTo(sbMap);
      osmLayer.on("tileerror", () => {
        if (!sbMap.hasLayer(fallbackLayer)) {
          fallbackLayer.addTo(sbMap);
        }
      });

      sbMap.on("click", (e) => {
        const { lat, lng } = e.latlng;
        const promptMsg = langIsEn()
          ? "Enter name for this pinned place / school / route / stall:"
          : "इस पिन किए गए स्थान / स्कूल / मार्ग / ठेला का नाम लिखें:";
        const entered = window.prompt(promptMsg, document.getElementById("sbMapPlaceInput")?.value || "");
        const finalName = (entered || "").trim() || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

        updateInputsFromCoords(lat, lng, finalName);
        pinOnMap(lat, lng, 14, `<strong>${finalName}</strong><br>${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        setStatus(`लोकेशन सेट: ${finalName}`, `Location set: ${finalName}`);
      });
    }

    setTimeout(() => {
      sbMap.invalidateSize();
      sbMap.setView([22.5937, 78.9629], 5);
    }, 140);
  }

  function fetchMyLocationNow() {
    buildOrRefreshIndiaMap();
    if (!navigator.geolocation) {
      setStatus("इस ब्राउज़र में लोकेशन उपलब्ध नहीं है।", "Geolocation is not supported in this browser.");
      return;
    }

    setStatus("आपकी लोकेशन निकाली जा रही है...", "Fetching your current location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const promptMsg = langIsEn()
          ? "Location found! Enter place / work name to save:"
          : "लोकेशन मिल गई! सेव करने के लिए स्थान या कार्य का नाम लिखें:";
        const entered = window.prompt(promptMsg, document.getElementById("sbMapPlaceInput")?.value || "");
        const finalName = (entered || "").trim() || (langIsEn() ? "My Current Location" : "मेरी वर्तमान लोकेशन");

        updateInputsFromCoords(latitude, longitude, finalName);
        pinOnMap(
          latitude,
          longitude,
          15,
          `<strong>${finalName}</strong><br>${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
        );
        setStatus(`वर्तमान लोकेशन पिन हुई: ${finalName}`, `Pinned current location: ${finalName}`);
      },
      () => {
        setStatus(
          "लोकेशन अनुमति बंद है या लोकेशन नहीं मिल सकी। मैप पर क्लिक करके पिन लगाएँ।",
          "Location permission denied or unavailable. Click on the map to pin."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function wireMapControls() {
    document.getElementById("sbMapEdgeBtn")?.addEventListener("click", () => {
      setTimeout(buildOrRefreshIndiaMap, 120);
    });

    document.getElementById("sbShowIndiaMapBtn")?.addEventListener("click", () => {
      buildOrRefreshIndiaMap();
      setStatus("पूरा भारत मैप दिख रहा है।", "Showing full India map.");
    });

    document.getElementById("sbUseCurrentGpsBtn")?.addEventListener("click", fetchMyLocationNow);

    // Clicking a saved survey record jumps to its coordinates if present
    document.getElementById("sbMapSavedList")?.addEventListener("click", (e) => {
      const card = e.target.closest(".sb-map-record");
      if (!card || !sbMap) return;
      const text = card.textContent || "";
      const coordMatch = text.match(/([-+]?\d+\.\d+)[°\s]*[NS]?[,\s]+([-+]?\d+\.\d+)/i);
      if (coordMatch) {
        const lat = parseFloat(coordMatch[1]);
        const lng = parseFloat(coordMatch[2]);
        pinOnMap(lat, lng, 14, `<strong>${text.slice(0, 60)}</strong>`);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wireMapControls, { once: true });
  } else {
    wireMapControls();
  }
})();
/* ============================================================
   SHRAMBODH // FIX OSM 403 BLOCKED WITH RELIABLE TILES & FALLBACK (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  function patchMapAgainst403() {
    const mapBox = document.getElementById("sbLeafletMap");
    if (!mapBox || !window.L) return;

    const statusEl = document.getElementById("sbLeafletStatus");
    const isEn = document.getElementById("language")?.value === "en";

    // Build clean map instance if not present or replace blocked OSM tiles
    if (mapBox._leaflet_id) {
      mapBox._leaflet_id = null;
      mapBox.innerHTML = "";
    }

    const startLat = 22.7260;
    const startLng = 75.7571;

    const map = window.L.map(mapBox, { center: [startLat, startLng], zoom: 6 });

    const esriStreets = window.L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      { maxZoom: 19, attribution: "Tiles &copy; Esri" }
    );

    const cartoPositron = window.L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
      { maxZoom: 19, attribution: "&copy; OpenStreetMap &copy; CARTO" }
    );

    let tileErrors = 0;

    function showOfflineIndiaFallback(lat, lng, label) {
      if (mapBox.querySelector(".sb-offline-map-fallback")) return;
      const fb = document.createElement("div");
      fb.className = "sb-offline-map-fallback";
      fb.style.cssText =
        "position:absolute;inset:0;z-index:500;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(145deg,#091933,#132b52);color:#e8f6ff;padding:16px;text-align:center;";
      fb.innerHTML = `
        <div style="font-size:14px;font-weight:600;margin-bottom:6px;">
          ${isEn ? "Map Tile Server Blocked (403) — Offline India Pin Active" : "मैप टाइल सर्वर ब्लॉक (403) — ऑफलाइन भारत लोकेशन सक्रिय"}
        </div>
        <div style="font-size:12px;color:#9beeff;">
          ${label || "Indore / India"} (${lat}, ${lng})
        </div>
      `;
      mapBox.appendChild(fb);
    }

    esriStreets.on("tileerror", () => {
      tileErrors += 1;
      if (tileErrors === 3 && !map.hasLayer(cartoPositron)) {
        map.removeLayer(esriStreets);
        cartoPositron.addTo(map);
      } else if (tileErrors >= 8) {
        showOfflineIndiaFallback(startLat, startLng, "22.7260, 75.7571");
      }
    });

    esriStreets.addTo(map);

    let marker = window.L.marker([startLat, startLng])
      .addTo(map)
      .bindPopup(`<strong>${startLat}, ${startLng}</strong>`)
      .openPopup();

    map.on("click", (e) => {
      const lat = Number(e.latlng.lat.toFixed(5));
      const lng = Number(e.latlng.lng.toFixed(5));
      const ask = isEn
        ? "Enter place / school / route / stall name:"
        : "इस लोकेशन के लिए स्थान / स्कूल / मार्ग / ठेला का नाम लिखें:";
      const placeVal = document.getElementById("sbMapPlaceInput")?.value || "";
      const entered = window.prompt(ask, placeVal);
      const finalName = (entered || "").trim() || `${lat}, ${lng}`;

      if (marker) marker.setLatLng([lat, lng]);
      else marker = window.L.marker([lat, lng]).addTo(map);

      marker.bindPopup(`<strong>${finalName}</strong><br>${lat}, ${lng}`).openPopup();

      const coordsEl = document.getElementById("sbMapCoords");
      if (coordsEl) {
        coordsEl.textContent = isEn
          ? `Pinned Location: ${lat}° N, ${lng}° E`
          : `पिन की गई लोकेशन: ${lat}° N, ${lng}° E`;
      }
      const placeEl = document.getElementById("sbMapPlaceInput");
      if (placeEl) placeEl.value = finalName;
      if (statusEl) {
        statusEl.textContent = isEn ? `Pinned: ${finalName}` : `लोकेशन सेट: ${finalName}`;
      }
    });

    const gpsBtn = document.getElementById("sbUseCurrentGpsBtn");
    if (gpsBtn) {
      gpsBtn.onclick = () => {
        if (!navigator.geolocation) return;
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = Number(pos.coords.latitude.toFixed(5));
            const lng = Number(pos.coords.longitude.toFixed(5));
            const ask = isEn
              ? "Location found! Enter place / work name:"
              : "लोकेशन मिल गई! स्थान या कार्य का नाम लिखें:";
            const entered = window.prompt(ask, document.getElementById("sbMapPlaceInput")?.value || "");
            const finalName = (entered || "").trim() || (isEn ? "My Location" : "मेरी लोकेशन");

            map.setView([lat, lng], 14);
            if (marker) marker.setLatLng([lat, lng]);
            else marker = window.L.marker([lat, lng]).addTo(map);
            marker.bindPopup(`<strong>${finalName}</strong><br>${lat}, ${lng}`).openPopup();

            const coordsEl = document.getElementById("sbMapCoords");
            if (coordsEl) {
              coordsEl.textContent = isEn
                ? `Pinned Location: ${lat}° N, ${lng}° E`
                : `पिन की गई लोकेशन: ${lat}° N, ${lng}° E`;
            }
            const placeEl = document.getElementById("sbMapPlaceInput");
            if (placeEl) placeEl.value = finalName;
          },
          () => {
            if (statusEl) {
              statusEl.textContent = isEn ? "Location permission denied." : "लोकेशन अनुमति नहीं मिली।";
            }
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      };
    }

    setTimeout(() => map.invalidateSize(), 150);
  }

  document.getElementById("sbMapEdgeBtn")?.addEventListener("click", () => {
    setTimeout(patchMapAgainst403, 140);
  });

  document.getElementById("sbShowIndiaMapBtn")?.addEventListener("click", () => {
    setTimeout(patchMapAgainst403, 80);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(patchMapAgainst403, 200), { once: true });
  } else {
    setTimeout(patchMapAgainst403, 200);
  }
})();
/* ============================================================
   SHRAMBODH // OSM REFERRER-POLICY & TILE FALLBACK PATCH (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  function applyOsmPolicyAndFallback() {
    const mapBox = document.getElementById("sbLeafletMap");
    if (!mapBox || !window.L) return;

    try {
      if (window.L.TileLayer && window.L.TileLayer.prototype && window.L.TileLayer.prototype.options) {
        window.L.TileLayer.prototype.options.referrerPolicy = "strict-origin-when-cross-origin";
      }
    } catch (_) {}

    if (window.location.protocol === "file:") {
      const statusEl = document.getElementById("sbLeafletStatus");
      const isEn = document.getElementById("language")?.value === "en";
      if (statusEl) {
        statusEl.textContent = isEn
          ? "Tip: Open via http://localhost (Live Server) instead of file:// for cleaner map tile loading."
          : "सुझाव: मैप टाइल्स बेहतर चलने के लिए file:// के बजाय http://localhost (Live Server) से खोलें।";
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(applyOsmPolicyAndFallback, 250), { once: true });
  } else {
    setTimeout(applyOsmPolicyAndFallback, 250);
  }
})();
/* ============================================================
   SHRAMBODH // RED EYE CONTROL FOR DIGITAL SCREEN & ROBOT (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  function clearEyeModes() {
    document.body.classList.remove("sb-eye-red", "sb-eye-blue", "sb-eye-yellow");
    document.querySelectorAll(".sb-eye-mode-btn").forEach((b) => b.classList.remove("is-active"));
  }

  function activateRedEye() {
    clearEyeModes();
    document.body.classList.add("sb-eye-red");
    const redBtn = document.getElementById("sbHoloRedEyeBtn");
    if (redBtn) redBtn.classList.add("is-active");

    // Also update SVG eye fills to bright red if present
    document.querySelectorAll("svg circle, svg ellipse").forEach((el) => {
      const fill = (el.getAttribute("fill") || "").toLowerCase();
      if (fill.includes("9ef6ff") || fill.includes("6de8ff") || fill.includes("ffd700") || fill.includes("3987ff")) {
        el.dataset.sbOrigFill = el.dataset.sbOrigFill || el.getAttribute("fill");
        el.setAttribute("fill", "#ff2a4b");
      }
    });
  }

  function activateOtherEye(modeClass, btnId) {
    clearEyeModes();
    document.body.classList.add(modeClass);
    const btn = document.getElementById(btnId);
    if (btn) btn.classList.add("is-active");

    document.querySelectorAll("svg circle, svg ellipse").forEach((el) => {
      if (el.dataset.sbOrigFill) {
        el.setAttribute("fill", el.dataset.sbOrigFill);
      }
    });
  }

  function injectEyeButtons() {
    const stage =
      document.getElementById("sb-touch-holo-stage") ||
      document.getElementById("sbBigBlueStage") ||
      document.querySelector(".sb-holo-panel, .holo-panel, [class*='holo']");

    const targetHost = stage || document.body;
    if (!targetHost || document.getElementById("sbEyeModeBar")) return;

    const bar = document.createElement("div");
    bar.id = "sbEyeModeBar";
    bar.className = "sb-eye-mode-bar";
    bar.innerHTML = `
      <button type="button" id="sbHoloBlueEyeBtn" class="sb-eye-mode-btn">🔵 नीली आंख</button>
      <button type="button" id="sbHoloYellowEyeBtn" class="sb-eye-mode-btn">🟡 पीली आंख</button>
      <button type="button" id="sbHoloRedEyeBtn" class="sb-eye-mode-btn">🔴 लाल आंख</button>
    `;

    // Place inside holo stage if available, otherwise keep tucked cleanly
    if (stage) {
      stage.prepend(bar);
    } else {
      bar.style.position = "fixed";
      bar.style.top = "62px";
      bar.style.right = "22px";
      document.body.appendChild(bar);
    }

    document.getElementById("sbHoloBlueEyeBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      activateOtherEye("sb-eye-blue", "sbHoloBlueEyeBtn");
    });

    document.getElementById("sbHoloYellowEyeBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      activateOtherEye("sb-eye-yellow", "sbHoloYellowEyeBtn");
    });

    document.getElementById("sbHoloRedEyeBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      activateRedEye();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectEyeButtons, { once: true });
  } else {
    injectEyeButtons();
  }
})();
/* ============================================================
   SHRAMBODH // ATTACH NEXT TO AGENTIC & ACTIVATE RED EYE (APPEND AT END)
   ============================================================ */

(() => {
  "use strict";

  function dockDigitalScreenBesideAgentic() {
    const holoBtn =
      document.getElementById("sbHoloTriggerBtn") ||
      document.querySelector(".sb-holo-launcher");
    if (!holoBtn) return;

    // Find the element containing "AGENTIC WORK COMPANION" (or "AGENTTIC")
    const candidates = Array.from(document.querySelectorAll("button, a, div, span"));
    const agenticEl = candidates.find((el) => {
      if (el === holoBtn || el.contains(holoBtn)) return false;
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim().toUpperCase();
      return (txt.includes("AGENTIC WORK") || txt.includes("AGENTTIC WORK")) && txt.length < 60;
    });

    holoBtn.classList.add("sb-holo-next-to-agentic");

    if (agenticEl && agenticEl.parentNode) {
      const parent = agenticEl.parentNode;
      parent.style.display = parent.style.display || "flex";
      parent.style.alignItems = "center";
      if (agenticEl.previousElementSibling !== holoBtn) {
        parent.insertBefore(holoBtn, agenticEl);
      }
    }
  }

  function applyRedEyeVisuals(enableRed) {
    document.body.classList.toggle("sb-red-eye-active", enableRed);

    const targets = document.querySelectorAll(
      ".sb-blue-hero-bot, #sb-robot-background, #sb-robot-background img, .sb-holo-eye, [class*='robot'], [class*='eye'], [id*='robot'], [id*='holo'] img"
    );

    targets.forEach((el) => {
      if (el.id === "sbHoloTriggerBtn" || el.closest("#sbEyeModeBar")) return;
      el.classList.toggle("sb-red-eye-target", enableRed);
    });
  }

  function bindRedEyeButtons() {
    // Also tag existing buttons containing "लाल आंख" or "लाल"
    document.querySelectorAll("button").forEach((btn) => {
      const t = (btn.textContent || "").trim();
      if (t.includes("लाल आंख") || t.includes("लाल आँख")) {
        btn.dataset.eye = "red";
      } else if (t.includes("नीली आंख") || t.includes("नीली आँख")) {
        btn.dataset.eye = "blue";
      } else if (t.includes("पीली आंख") || t.includes("पीली आँख")) {
        btn.dataset.eye = "yellow";
      }
    });

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const mode = btn.dataset.eye;
      if (!mode) return;

      e.stopPropagation();
      if (mode === "red") {
        applyRedEyeVisuals(true);
      } else {
        applyRedEyeVisuals(false);
      }
    });
  }

  function runFix() {
    dockDigitalScreenBesideAgentic();
    bindRedEyeButtons();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(runFix, 150), { once: true });
  } else {
    setTimeout(runFix, 150);
  }
})();
/* ============================================================
   SHRAMBODH // PLACE DIGITAL SCREEN BESIDE AGENTIC + RED EYE (END)
   ============================================================ */

(() => {
  "use strict";

  function positionBesideAgentic() {
    const holoBtn =
      document.getElementById("sbHoloTriggerBtn") ||
      document.querySelector(".sb-holo-launcher");
    if (!holoBtn) return;

    holoBtn.classList.remove("sb-holo-next-to-agentic");
    holoBtn.classList.add("sb-holo-docked");

    // If AGENTIC button is inside a flex/header bar, align right next to it
    const agenticCandidate = Array.from(document.querySelectorAll("button, a, div, span")).find((el) => {
      if (el === holoBtn || el.contains(holoBtn)) return false;
      const t = (el.textContent || "").replace(/\s+/g, " ").trim().toUpperCase();
      return (t.includes("AGENTIC WORK") || t.includes("AGENTTIC WORK")) && t.length < 60;
    });

    if (agenticCandidate && agenticCandidate.parentElement) {
      const rect = agenticCandidate.getBoundingClientRect();
      if (rect && rect.right > 0 && rect.top >= 0 && rect.top < 120) {
        const rightOffset = Math.max(120, Math.round(window.innerWidth - rect.left + 10));
        holoBtn.style.setProperty("right", `${rightOffset}px`, "important");
        holoBtn.style.setProperty("top", `${Math.max(10, Math.round(rect.top))}px`, "important");
      }
    }
  }

  function triggerRedEyeMode() {
    document.body.classList.add("sb-red-eye-mode");

    // Apply red glow to robot / holo visuals
    document
      .querySelectorAll(
        "#sb-robot-background, #sb-robot-background img, .sb-blue-hero-bot, #sb-touch-holo-stage img, #sb-touch-holo-stage svg, [class*='robot'], [class*='holo']"
      )
      .forEach((el) => {
        if (el.id === "sbHoloTriggerBtn" || el.id === "sbRedEyeBtn") return;
        el.classList.add("sb-red-glow-active");
      });

    // Update status text if "आँख:" is shown
    document.querySelectorAll("*").forEach((el) => {
      if (el.children.length === 0 && (el.textContent || "").includes("आँख:")) {
        el.textContent = (el.textContent || "").replace(/आँख:\s*[^|]+/, "आँख: लाल ");
      }
    });
  }

  function clearRedEyeMode() {
    document.body.classList.remove("sb-red-eye-mode");
    document.querySelectorAll(".sb-red-glow-active").forEach((el) => {
      el.classList.remove("sb-red-glow-active");
    });
  }

  function ensureRedEyeButtonInHoloBar() {
    if (document.getElementById("sbRedEyeBtn")) return;

    // Look for the bar containing "नीली आँख" / "डांस मोड" / "सामान्य"
    const allEls = Array.from(document.querySelectorAll("div, header, nav, section"));
    const eyeBar = allEls.find((el) => {
      const txt = (el.textContent || "");
      return txt.includes("नीली आँख") && txt.includes("डांस मोड") && el.querySelectorAll("button").length >= 3;
    });

    const redBtn = document.createElement("button");
    redBtn.type = "button";
    redBtn.id = "sbRedEyeBtn";
    redBtn.textContent = "🔴 लाल आंख";

    redBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerRedEyeMode();
    });

    if (eyeBar) {
      eyeBar.appendChild(redBtn);
    } else {
      redBtn.style.position = "fixed";
      redBtn.style.top = "20px";
      redBtn.style.right = "20px";
      redBtn.style.zIndex = "99999";
      document.body.appendChild(redBtn);
    }

    // Also hook any other eye buttons so switching to Blue/Yellow/Normal resets red glow
    document.querySelectorAll("button").forEach((btn) => {
      const t = (btn.textContent || "").trim();
      if (t.includes("नीली आँख") || t.includes("पीली आँख") || t.includes("डांस मोड") || t.includes("बैठना मोड") || t === "सामान्य") {
        btn.addEventListener("click", () => {
          if (!t.includes("लाल")) clearRedEyeMode();
        });
      }
    });
  }

  function initAll() {
    positionBesideAgentic();
    ensureRedEyeButtonInHoloBar();
  }

  window.addEventListener("resize", positionBesideAgentic);
  document.getElementById("sbHoloTriggerBtn")?.addEventListener("click", () => {
    setTimeout(ensureRedEyeButtonInHoloBar, 120);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(initAll, 150), { once: true });
  } else {
    setTimeout(initAll, 150);
  }
})();
/* ============================================================
   SHRAMBODH // PLACE BESIDE AGENTIC (12PX GAP) & RED EYE TRIGGER (END)
   ============================================================ */

(() => {
  "use strict";

  function snapBesideAgentic() {
    const holoBtn =
      document.getElementById("sbHoloTriggerBtn") ||
      document.querySelector(".sb-holo-launcher");
    if (!holoBtn) return;

    holoBtn.classList.remove("sb-holo-docked", "sb-holo-next-to-agentic");
    holoBtn.classList.add("sb-holo-snapped");

    // Locate the AGENTIC WORK COMPANION button/chip on the top bar
    const candidates = Array.from(document.querySelectorAll("button, a, div, span"));
    const agenticEl = candidates.find((el) => {
      if (el === holoBtn || el.contains(holoBtn)) return false;
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim().toUpperCase();
      if (!(txt.includes("AGENTIC WORK") || txt.includes("AGENTTIC WORK")) || txt.length > 60) {
        return false;
      }
      const r = el.getBoundingClientRect();
      return r.width > 60 && r.height > 20 && r.top >= 0 && r.top < 110;
    });

    if (agenticEl) {
      const rect = agenticEl.getBoundingClientRect();
      // Place 12px to the left of AGENTIC button, aligned vertically at its center
      const btnWidth = holoBtn.offsetWidth || 126;
      const targetLeft = Math.max(12, Math.round(rect.left - btnWidth - 12));
      const targetTop = Math.max(8, Math.round(rect.top + (rect.height - 36) / 2));

      holoBtn.style.setProperty("position", "fixed", "important");
      holoBtn.style.setProperty("left", `${targetLeft}px`, "important");
      holoBtn.style.setProperty("right", "auto", "important");
      holoBtn.style.setProperty("top", `${targetTop}px`, "important");
      holoBtn.style.setProperty("height", "36px", "important");
    }
  }

  function setRedEyeVisualState(active) {
    document.body.classList.toggle("sb-red-eye-on", active);

    const visualTargets = document.querySelectorAll(
      "#sb-robot-background, #sb-robot-background img, .sb-blue-hero-bot, [id*='holo'] img, [id*='holo'] svg, [class*='holo'] img, [class*='holo'] svg, [class*='robot'], [id*='robot']"
    );

    visualTargets.forEach((el) => {
      if (el.id === "sbHoloTriggerBtn" || el.id === "sbRedEyeActionBtn") return;
      el.classList.toggle("sb-red-eye-glow", active);
    });

    // Update visible eye status text ("आँख: नीली" -> "आँख: लाल")
    document.querySelectorAll("p, span, div, strong, b").forEach((el) => {
      if (el.children.length === 0 && (el.textContent || "").includes("आँख:")) {
        if (active) {
          el.dataset.sbPrevEyeText = el.dataset.sbPrevEyeText || el.textContent;
          el.textContent = el.textContent.replace(/आँख:\s*[^|]+/, "आँख: लाल ");
        } else if (el.dataset.sbPrevEyeText) {
          el.textContent = el.dataset.sbPrevEyeText;
        }
      }
    });
  }

  function attachRedEyeToHoloTopBar() {
    if (document.getElementById("sbRedEyeActionBtn")) return;

    // Find container holding "नीली आँख" and "सामान्य"
    const allContainers = Array.from(document.querySelectorAll("div, header, nav"));
    const modeContainer = allContainers.find((el) => {
      const text = el.textContent || "";
      return text.includes("नीली आँख") && text.includes("सामान्य") && el.querySelectorAll("button").length >= 4;
    });

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "sbRedEyeActionBtn";
    btn.textContent = "🔴 लाल आंख";

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      setRedEyeVisualState(true);
    });

    if (modeContainer) {
      // Insert right before the close ("×") button if present
      const closeBtn = Array.from(modeContainer.querySelectorAll("button")).find(
        (b) => (b.textContent || "").trim() === "×" || (b.textContent || "").trim() === "✕"
      );
      if (closeBtn) {
        modeContainer.insertBefore(btn, closeBtn);
      } else {
        modeContainer.appendChild(btn);
      }
    }

    // Reset red glow when switching to other modes inside Holo screen
    document.querySelectorAll("button").forEach((b) => {
      const label = (b.textContent || "").trim();
      if (
        b.id !== "sbRedEyeActionBtn" &&
        (label.includes("नीली आँख") ||
          label.includes("पीली आँख") ||
          label.includes("डांस मोड") ||
          label.includes("बैठना मोड") ||
          label === "सामान्य")
      ) {
        b.addEventListener("click", () => setRedEyeVisualState(false));
      }
    });
  }

  function runUpdates() {
    snapBesideAgentic();
    attachRedEyeToHoloTopBar();
  }

  window.addEventListener("resize", snapBesideAgentic);
  document.addEventListener("click", () => {
    setTimeout(runUpdates, 80);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(runUpdates, 150), { once: true });
  } else {
    setTimeout(runUpdates, 150);
  }
})();
const mapPanel = document.querySelector(".sb-map-edge-panel");

// पैनल के अंदर बंद करने का बटन अपने आप जोड़ने का फ़ंक्शन
function ensureMapCloseButton(panel) {
  if (!panel || panel.querySelector(".sb-map-close-btn")) return;

  const header = document.createElement("div");
  header.className = "sb-map-header";

  const title = document.createElement("span");
  title.textContent = "मैप / लोकेशन";
  title.style.color = "#f9fafb";
  title.style.fontWeight = "600";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "sb-map-close-btn";
  closeBtn.setAttribute("aria-label", "मैप बंद करें");
  closeBtn.textContent = "✕ बंद करें";
  closeBtn.addEventListener("click", closeMapPanel);

  header.append(title, closeBtn);
  panel.prepend(header);
}

function openMapPanel(leafletMapInstance) {
  if (!mapPanel) return;
  ensureMapCloseButton(mapPanel);
  mapPanel.style.display = "flex";
  mapPanel.classList.add("is-open");

  // कंटेनर बड़ा होने के बाद Leaflet को साइज री-कैलकुलेट करने के लिए
  setTimeout(() => {
    const mapObj = leafletMapInstance || window.sbLeafletMap || window.leafletMap;
    if (mapObj && typeof mapObj.invalidateSize === "function") {
      mapObj.invalidateSize();
    }
  }, 100);
}

function closeMapPanel() {
  if (!mapPanel) return;
  mapPanel.classList.remove("is-open");
  mapPanel.style.display = "none";
}

// Escape दबाने पर पैनल बंद करने के लिए
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && mapPanel && mapPanel.classList.contains("is-open")) {
    closeMapPanel();
  }
});
(function initShramBodhLiveMap() {
  const INDIA_CENTER = [20.5937, 78.9629];
  let map = null;
  let userMarker = null;
  let accuracyCircle = null;
  let watchId = null;

  function getOrCreateMapContainer() {
    const existing =
      document.getElementById("map") ||
      document.getElementById("sbLeafletMap") ||
      document.querySelector("#sbMapEdgePanel .sb-leaflet-box");

    if (existing) {
      if (!existing.style.height) existing.style.height = "400px";
      if (!existing.style.width) existing.style.width = "100%";
      return existing;
    }

    const parent = document.getElementById("sbMapEdgePanel") || document.body;
    const div = document.createElement("div");
    div.id = "map";
    div.style.width = "100%";
    div.style.height = "400px";
    div.style.borderRadius = "12px";
    parent.appendChild(div);
    return div;
  }

  function refreshMap() {
    if (!map) return;
    setTimeout(() => {
      map.invalidateSize(true);
    }, 150);
  }

  function initMap() {
    if (typeof window.L === "undefined") return;

    const container = getOrCreateMapContainer();
    if (!container) return;

    if (!map) {
      if (container._leaflet_id) return;

      map = L.map(container, {
        center: INDIA_CENTER,
        zoom: 5,
        zoomControl: true
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
      }).addTo(map);

      L.marker(INDIA_CENTER).addTo(map).bindPopup("भारत").openPopup();
      window.sbMapInstance = map;
    }

    refreshMap();
  }

  function updateLiveLocation(position) {
    initMap();
    if (!map) return;

    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    const accuracy = position.coords.accuracy || 40;

    if (userMarker) map.removeLayer(userMarker);
    if (accuracyCircle) map.removeLayer(accuracyCircle);

    userMarker = L.marker([lat, lng])
      .addTo(map)
      .bindPopup(`आपकी वर्तमान लोकेशन (${lat.toFixed(4)}, ${lng.toFixed(4)})`)
      .openPopup();

    accuracyCircle = L.circle([lat, lng], { radius: accuracy }).addTo(map);

    map.setView([lat, lng], 15);
    refreshMap();
  }

  function handleLocationError() {
    initMap();
    if (map) {
      map.setView(INDIA_CENTER, 5);
      refreshMap();
    }
  }

  function fetchLiveLocation() {
    initMap();
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      updateLiveLocation,
      handleLocationError,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }

    watchId = navigator.geolocation.watchPosition(
      updateLiveLocation,
      handleLocationError,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 2000 }
    );
  }

  document.addEventListener("click", (event) => {
    const target = event.target.closest("button, a");
    if (!target) return;
    const label = (target.textContent || "").trim();

    if (target.dataset.dockTarget === "map" || /मैप|map/i.test(label)) {
      setTimeout(refreshMap, 180);
    }

    if (/लोकेशन|location/i.test(label)) {
      setTimeout(fetchLiveLocation, 120);
    }
  });

  const panel = document.getElementById("sbMapEdgePanel");
  if (panel) {
    const observer = new MutationObserver(() => {
      if (getComputedStyle(panel).display !== "none") {
        initMap();
      }
    });
    observer.observe(panel, { attributes: true, attributeFilter: ["style", "class"] });
  }

  window.addEventListener("load", () => {
    setTimeout(initMap, 250);
  });
})();
(function startShramBodhMapClean() {
  const INDIA = [20.5937, 78.9629];
  let map = null;
  let userMarker = null;
  let accuracyCircle = null;
  let clickPin = null;

  function getPanel() {
    return document.getElementById("sbMapEdgePanel") || document.body;
  }

  function ensureMapBox() {
    const panel = getPanel();
    let box = document.getElementById("sbWorkingMapBox");

    if (!box) {
      box = document.createElement("div");
      box.id = "sbWorkingMapBox";
      box.style.width = "100%";
      box.style.height = "380px";
      box.style.minHeight = "340px";
      box.style.marginTop = "10px";
      box.style.borderRadius = "12px";
      box.style.overflow = "hidden";
      box.style.position = "relative";
      box.style.zIndex = "5";

      // "मेरी वर्तमान लोकेशन लें" बटन के पास या पैनल के अंदर रखें
      const locBtn = Array.from(panel.querySelectorAll("button")).find((b) =>
        /वर्तमान लोकेशन|location/i.test(b.textContent || "")
      );
      if (locBtn && locBtn.parentElement) {
        locBtn.parentElement.insertAdjacentElement("afterend", box);
      } else {
        panel.appendChild(box);
      }
    }

    return box;
  }

  function buildMap() {
    if (typeof window.L === "undefined") {
      return false;
    }

    const box = ensureMapBox();
    if (!box) return false;

    if (map) {
      setTimeout(() => map.invalidateSize(true), 120);
      return true;
    }

    // यदि पहले से कोई अटका हुआ खाली इंस्टेंस है तो साफ़ करें
    if (box._leaflet_id) {
      box._leaflet_id = null;
      box.innerHTML = "";
    }

    map = L.map(box, {
      center: INDIA,
      zoom: 5,
      zoomControl: true
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);

    L.marker(INDIA).addTo(map).bindPopup("भारत");

    // मैप पर क्लिक करके पिन लगाने की सुविधा
    map.on("click", (e) => {
      if (clickPin) map.removeLayer(clickPin);
      clickPin = L.marker(e.latlng)
        .addTo(map)
        .bindPopup(`पिन: ${e.latlng.lat.toFixed(4)}° N, ${e.latlng.lng.toFixed(4)}° E`)
        .openPopup();
    });

    window.sbMapInstance = map;
    setTimeout(() => map.invalidateSize(true), 150);
    return true;
  }

  function goToLiveLocation() {
    buildMap();
    if (!map || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = pos.coords.accuracy || 50;

        if (userMarker) map.removeLayer(userMarker);
        if (accuracyCircle) map.removeLayer(accuracyCircle);

        userMarker = L.marker([lat, lng])
          .addTo(map)
          .bindPopup(`वर्तमान लोकेशन (${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E)`)
          .openPopup();

        accuracyCircle = L.circle([lat, lng], { radius: acc }).addTo(map);
        map.setView([lat, lng], 15);
        setTimeout(() => map.invalidateSize(true), 150);
      },
      () => {
        map.setView(INDIA, 5);
        setTimeout(() => map.invalidateSize(true), 150);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  // जब तक Leaflet (`L`) उपलब्ध न हो तब तक जाँचें
  let attempts = 0;
  const waiter = setInterval(() => {
    attempts += 1;
    if (buildMap() || attempts > 40) {
      clearInterval(waiter);
    }
  }, 200);

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button, a");
    if (!btn) return;
    const text = (btn.textContent || "").trim();

    if (btn.dataset.dockTarget === "map" || /मैप|map/i.test(text)) {
      setTimeout(() => {
        buildMap();
        if (map) map.invalidateSize(true);
      }, 180);
    }

    if (/लोकेशन|location/i.test(text)) {
      setTimeout(goToLiveLocation, 120);
    }
  });

  const panel = document.getElementById("sbMapEdgePanel");
  if (panel) {
    const obs = new MutationObserver(() => {
      if (getComputedStyle(panel).display !== "none") {
        buildMap();
        if (map) setTimeout(() => map.invalidateSize(true), 180);
      }
    });
    obs.observe(panel, { attributes: true, attributeFilter: ["style", "class"] });
  }
})();
/* =========================================================
   SHRAMBODH UNIFIED LEAFLET MAP & GPS FIX (APPEND AT END)
========================================================= */
(function () {
  if (window.__SB_UNIFIED_MAP_FIX_V2__) return;
  window.__SB_UNIFIED_MAP_FIX_V2__ = true;

  let sbMap = null;
  let sbPinMarker = null;
  let sbLiveMarker = null;
  let sbLiveCircle = null;
  let sbWatchId = null;
  let leafletLoading = false;

  // 1. यदि Leaflet CDN लोड नहीं है तो अपने आप लोड करें
  function ensureLeafletLoaded(callback) {
    if (window.L && typeof window.L.map === "function") {
      callback();
      return;
    }
    if (!document.getElementById("sb-leaflet-css-cdn")) {
      const link = document.createElement("link");
      link.id = "sb-leaflet-css-cdn";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }
    if (!leafletLoading && !document.getElementById("sb-leaflet-js-cdn")) {
      leafletLoading = true;
      const script = document.createElement("script");
      script.id = "sb-leaflet-js-cdn";
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.onload = () => {
        leafletLoading = false;
        callback();
      };
      script.onerror = () => {
        leafletLoading = false;
        const st = document.getElementById("sbLeafletStatus");
        if (st) st.textContent = "इंटरनेट न होने से मैप टाइल्स लोड नहीं हो सकीं।";
      };
      document.head.appendChild(script);
    } else {
      const waitTimer = setInterval(() => {
        if (window.L && typeof window.L.map === "function") {
          clearInterval(waitTimer);
          callback();
        }
      }, 150);
    }
  }

  // 2. डुप्लीकेट हेडर और अतिरिक्त मैप बॉक्स साफ करें
  function cleanupDuplicateMapUI() {
    const panel = document.getElementById("sbMapEdgePanel");
    if (!panel) return;

    const extraTop = document.getElementById("sbMapTopControls");
    if (extraTop) extraTop.remove();

    panel.querySelectorAll(":scope > .sb-map-header").forEach((el) => el.remove());

    const extraBox = document.getElementById("sbWorkingMapBox");
    if (extraBox) extraBox.remove();

    panel.querySelectorAll(".sb-offline-map-fallback").forEach((el) => el.remove());
  }

  // 3. कोऑर्डिनेट्स और स्टेटस अपडेट करने का हेल्पर
  function updateLocationText(lat, lng, label) {
    const coordsEl = document.getElementById("sbMapCoords");
    const statusEl = document.getElementById("sbLeafletStatus");
    const latStr = Number(lat).toFixed(4);
    const lngStr = Number(lng).toFixed(4);
    if (coordsEl) {
      coordsEl.textContent = `${label || "चयनित स्थान"} (${latStr}, ${lngStr})`;
    }
    if (statusEl && label) {
      statusEl.textContent = `${label} (${latStr}, ${lngStr})`;
    }
  }

  // 4. मैप को सिर्फ तभी बनाएँ जब पैनल खुला (visible) हो
  function initOrRefreshCleanMap() {
    const panel = document.getElementById("sbMapEdgePanel");
    const mapBox = document.getElementById("sbLeafletMap");
    if (!panel || !mapBox) return;

    cleanupDuplicateMapUI();

    const style = getComputedStyle(panel);
    if (style.display === "none") return;

    ensureLeafletLoaded(() => {
      // यदि पुराना टूटा हुआ मैप या खाली कंटेनर है तो साफ करके नया बनाएँ
      if (!sbMap || !mapBox.querySelector(".leaflet-pane")) {
        try {
          if (sbMap) sbMap.remove();
        } catch (e) {}
        mapBox._leaflet_id = null;
        mapBox.innerHTML = "";

        const defaultLat = 22.7196;
        const defaultLng = 75.8577;

        sbMap = L.map(mapBox, {
          center: [defaultLat, defaultLng],
          zoom: 12,
          zoomControl: true
        });
        window.sbMapInstance = sbMap;

        // OpenStreetMap + CartoDB ऑटो-फॉलबैक (ताकि मैप खाली न दिखे)
        const osmTiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap"
        });
        const cartoTiles = L.tileLayer(
          "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
          {
            maxZoom: 19,
            attribution: "&copy; OpenStreetMap &copy; CARTO"
          }
        );

        let fallbackUsed = false;
        osmTiles.on("tileerror", () => {
          if (!fallbackUsed) {
            fallbackUsed = true;
            sbMap.removeLayer(osmTiles);
            cartoTiles.addTo(sbMap);
          }
        });
        osmTiles.addTo(sbMap);

        sbPinMarker = L.marker([defaultLat, defaultLng]).addTo(sbMap);
        sbPinMarker.bindPopup("चयनित क्षेत्र: इंदौर").openPopup();

        sbMap.on("click", (e) => {
          const { lat, lng } = e.latlng;
          if (!sbPinMarker) {
            sbPinMarker = L.marker([lat, lng]).addTo(sbMap);
          } else {
            sbPinMarker.setLatLng([lat, lng]);
          }
          sbPinMarker.bindPopup("पिन किया गया स्थान").openPopup();
          updateLocationText(lat, lng, "मैप पर चुना गया स्थान");
        });
      }

      // मैप का साइज री-कैलकुलेट करें ताकि टाइल्स पूरी दिखें
      setTimeout(() => sbMap && sbMap.invalidateSize(true), 120);
      setTimeout(() => sbMap && sbMap.invalidateSize(true), 350);
    });
  }

  // 5. लाइव GPS लोकेशन और नेविगेशन ट्रैकिंग
  function startLiveGpsTracking() {
    const statusEl = document.getElementById("sbLeafletStatus");
    if (!navigator.geolocation) {
      if (statusEl) statusEl.textContent = "आपका ब्राउज़र GPS लोकेशन सपोर्ट नहीं करता।";
      return;
    }

    if (statusEl) statusEl.textContent = "आपकी लाइव लोकेशन खोजी जा रही है...";

    const onSuccess = (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const acc = Math.round(pos.coords.accuracy || 20);

      initOrRefreshCleanMap();
      setTimeout(() => {
        if (!sbMap || !window.L) return;

        if (sbLiveMarker) sbMap.removeLayer(sbLiveMarker);
        if (sbLiveCircle) sbMap.removeLayer(sbLiveCircle);

        sbLiveCircle = L.circle([lat, lng], {
          radius: acc,
          color: "#38bdf8",
          fillColor: "#38bdf8",
          fillOpacity: 0.2,
          weight: 2
        }).addTo(sbMap);

        sbLiveMarker = L.circleMarker([lat, lng], {
          radius: 8,
          color: "#ffffff",
          weight: 3,
          fillColor: "#2563eb",
          fillOpacity: 1
        }).addTo(sbMap);

        sbLiveMarker.bindPopup(`📍 आप यहाँ हैं (लगभग ${acc}m सटीकता)`).openPopup();
        sbMap.flyTo([lat, lng], 16, { duration: 1.0 });
        updateLocationText(lat, lng, `लाइव लोकेशन (±${acc}m)`);
      }, 220);
    };

    const onError = (err) => {
      let msg = "लोकेशन नहीं मिल सकी।";
      if (err && err.code === 1) {
        msg = "ब्राउज़र में लोकेशन (Location) की अनुमति दें।";
      } else if (location.protocol === "file:") {
        msg = "लाइव GPS के लिए प्रोजेक्ट को http://localhost या Live Server पर चलाएँ।";
      }
      if (statusEl) statusEl.textContent = msg;
    };

    navigator.geolocation.getCurrentPosition(onSuccess, onError, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0
    });

    if (sbWatchId !== null) navigator.geolocation.clearWatch(sbWatchId);
    sbWatchId = navigator.geolocation.watchPosition(onSuccess, () => {}, {
      enableHighAccuracy: true,
      maximumAge: 5000
    });
  }

  // 6. बटन और पैनल को सुरक्षित रूप से जोड़ें
  function bindCleanMapControls() {
    const panel = document.getElementById("sbMapEdgePanel");
    if (!panel) return;

    cleanupDuplicateMapUI();

    // क्लोज़ बटन के पुराने टकराने वाले क्लिक हटाकर एक साफ हैंडलर लगाएँ
    const closeBtn = document.getElementById("sbMapCloseBtn");
    if (closeBtn) {
      const cleanClose = closeBtn.cloneNode(true);
      closeBtn.parentNode.replaceChild(cleanClose, closeBtn);
      cleanClose.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        panel.classList.remove("is-open", "sb-map-expanded");
        panel.style.setProperty("display", "none", "important");
      });
    }

    // GPS बटन के पुराने टकराने वाले क्लिक हटाकर लाइव GPS लगाएँ
    const gpsBtn = document.getElementById("sbUseCurrentGpsBtn");
    if (gpsBtn) {
      const cleanGps = gpsBtn.cloneNode(true);
      gpsBtn.parentNode.replaceChild(cleanGps, gpsBtn);
      cleanGps.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        startLiveGpsTracking();
      });
    }

    // जब भी पैनल खुले (चाहे एजेंटिक डॉक से या किसी और बटन से), मैप को रीफ्रेश करें
    const obs = new MutationObserver(() => {
      if (getComputedStyle(panel).display !== "none") {
        panel.style.setProperty("display", "flex", "important");
        initOrRefreshCleanMap();
      }
    });
    obs.observe(panel, { attributes: true, attributeFilter: ["style", "class"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindCleanMapControls);
  } else {
    bindCleanMapControls();
  }
})();
/* ============================================================
   SHRAMBODH // HINDI-ENGLISH LANGUAGE SYNC FOR MAP & SURVEY
   Clean, Error-Free Sync Across Agentic Bar, Map & Survey
   ============================================================ */

(() => {
  "use strict";

  const SYNC_STORAGE_KEY = "sb_all_india_map_surveys_v1";

  const SYNC_ZONES = [
    { zoneHi: "मध्य प्रदेश — इंदौर", zoneEn: "Madhya Pradesh — Indore", lat: 22.7196, lng: 75.8577 },
    { zoneHi: "उत्तर प्रदेश — लखनऊ", zoneEn: "Uttar Pradesh — Lucknow", lat: 26.8467, lng: 80.9462 },
    { zoneHi: "दिल्ली — एनसीआर", zoneEn: "Delhi — NCR", lat: 28.6139, lng: 77.2090 },
    { zoneHi: "महाराष्ट्र — मुंबई", zoneEn: "Maharashtra — Mumbai", lat: 19.0760, lng: 72.8777 },
    { zoneHi: "राजस्थान — जयपुर", zoneEn: "Rajasthan — Jaipur", lat: 26.9124, lng: 75.7873 },
    { zoneHi: "गुजरात — अहमदाबाद", zoneEn: "Gujarat — Ahmedabad", lat: 23.0225, lng: 72.5714 },
    { zoneHi: "बिहार — पटना", zoneEn: "Bihar — Patna", lat: 25.5941, lng: 85.1376 },
    { zoneHi: "कर्नाटक — बेंगलुरु", zoneEn: "Karnataka — Bengaluru", lat: 12.9716, lng: 77.5946 }
  ];

  const syncState = {
    lang: "hi",
    zoneIndex: 0,
    lat: 22.7196,
    lng: 75.8577,
    place: "",
    statusKey: "ready",
    statusCustomHi: "",
    statusCustomEn: ""
  };

  function resolveCurrentLanguage() {
    try {
      if (window.ShramBodh && typeof window.ShramBodh.getLanguage === "function") {
        const g = String(window.ShramBodh.getLanguage()).toLowerCase();
        if (g === "en" || g === "hi") return g;
      }
    } catch (_) {}

    try {
      if (typeof window.currentLang === "string") {
        const c = window.currentLang.toLowerCase();
        if (c === "en" || c === "hi") return c;
      }
    } catch (_) {}

    const langSelect = document.getElementById("language");
    if (langSelect && (langSelect.value === "en" || langSelect.value === "hi")) {
      return langSelect.value;
    }

    const activeEn = document.getElementById("sb-ai-en")?.classList.contains("active");
    if (activeEn) return "en";

    return syncState.lang === "en" ? "en" : "hi";
  }

  function isEn() {
    return syncState.lang === "en";
  }

  function t(hiText, enText) {
    return isEn() ? enText : hiText;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function setTextById(id, text) {
    const node = document.getElementById(id);
    if (node) node.textContent = text;
  }

  function setPlaceholderById(id, text) {
    const node = document.getElementById(id);
    if (node) node.setAttribute("placeholder", text);
  }

  function readSavedSurveys() {
    try {
      const raw = localStorage.getItem(SYNC_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeSavedSurveys(items) {
    try {
      localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(items));
    } catch (_) {}
  }

  function setSyncStatus(key, customHi = "", customEn = "") {
    syncState.statusKey = key;
    syncState.statusCustomHi = customHi;
    syncState.statusCustomEn = customEn;
    renderSyncStatus();
  }

  function renderSyncStatus() {
    const latStr = Number(syncState.lat).toFixed(4);
    const lngStr = Number(syncState.lng).toFixed(4);
    const placeLabel = syncState.place || t("पिन किया गया स्थान", "Pinned Location");

    let text = "";
    switch (syncState.statusKey) {
      case "locating":
        text = t("वर्तमान लोकेशन खोजी जा रही है...", "Fetching current location...");
        break;
      case "pinned":
        text = t(
          `लोकेशन पिन हो गई: ${placeLabel} (${latStr}° N, ${lngStr}° E)`,
          `Location pinned: ${placeLabel} (${latStr}° N, ${lngStr}° E)`
        );
        break;
      case "saved":
        text = t(
          `सर्वेक्षण रिकॉर्ड सेव हो गया: ${placeLabel}`,
          `Survey record saved: ${placeLabel}`
        );
        break;
      case "no_gps":
        text = t("इस ब्राउज़र में GPS लोकेशन उपलब्ध नहीं है।", "GPS location is not supported in this browser.");
        break;
      case "denied":
        text = t(
          "लोकेशन अनुमति नहीं मिली। मैप पर क्लिक करके स्थान चुनें।",
          "Location permission denied. Click on the map to select a location."
        );
        break;
      case "custom":
        text = t(syncState.statusCustomHi, syncState.statusCustomEn);
        break;
      default:
        text = t(
          `मैप तैयार है — ${placeLabel} (${latStr}° N, ${lngStr}° E)`,
          `Map ready — ${placeLabel} (${latStr}° N, ${lngStr}° E)`
        );
        break;
    }

    setTextById("sbLeafletStatus", text);
  }

  function renderCoordinatesText() {
    const zone = SYNC_ZONES[syncState.zoneIndex] || SYNC_ZONES[0];
    const zoneName = isEn() ? zone.zoneEn : zone.zoneHi;
    const latStr = Number(syncState.lat).toFixed(4);
    const lngStr = Number(syncState.lng).toFixed(4);

    setTextById(
      "sbMapCoords",
      t(
        `क्षेत्र: ${zoneName} | निर्देशांक: ${latStr}° N, ${lngStr}° E`,
        `Zone: ${zoneName} | Coordinates: ${latStr}° N, ${lngStr}° E`
      )
    );
  }

  function applySurveyAndMapLabels() {
    // मेन ऑप्शन ("Map & Survey") अंग्रेजी रखकर अंदर के कंटेंट को सिंक करें
    const mapBtn = document.getElementById("sbMapEdgeBtn");
    if (mapBtn) {
      mapBtn.textContent = "🗺️ Map & Survey";
      mapBtn.setAttribute(
        "aria-label",
        t("Map & Survey — मैप और सर्वेक्षण खोलें", "Map & Survey — Open Map and Survey")
      );
    }

    setTextById(
      "sbMapTitle",
      t("कार्य मैप व सर्वेक्षण विवरण", "Work Map & Field Survey")
    );
    setTextById(
      "sbMapSub",
      t(
        "स्थान चुनें या पिन करें और सर्वेक्षण विवरण सेव करें।",
        "Select or pin a location and save survey details."
      )
    );
    setTextById("lblMapRole", t("भूमिका / कार्य क्षेत्र", "Role / Work Sector"));
    setTextById("lblMapPlace", t("स्थान / स्कूल / मार्ग का नाम", "Place / School / Route Name"));
    setTextById("lblMapNote", t("सर्वेक्षण नोट / कार्य विवरण", "Survey Note / Work Details"));
    setTextById("sbMapSaveSurveyBtn", t("सर्वेक्षण सेव करें", "Save Survey"));
    setTextById("sbUseCurrentGpsBtn", t("वर्तमान लोकेशन लें", "Use Current GPS"));
    setTextById("sbShowIndiaMapBtn", t("पूरा भारत मैप", "Full India Map"));

    setPlaceholderById(
      "sbMapPlaceInput",
      t("स्थान, स्कूल, रूट या ठेले का नाम लिखें...", "Enter place, school, route, or stall name...")
    );
    setPlaceholderById(
      "sbMapNoteInput",
      t("सर्वेक्षण या कार्य का विवरण लिखें...", "Write survey or work notes...")
    );

    renderCoordinatesText();
    renderSyncStatus();
  }

  function renderZoneButtons() {
    const grid = document.getElementById("sbAllIndiaGrid");
    if (!grid) return;

    grid.innerHTML = SYNC_ZONES.map((z, idx) => {
      const activeClass = idx === syncState.zoneIndex ? " is-pinned" : "";
      const label = escapeHtml(isEn() ? z.zoneEn : z.zoneHi);
      return `
        <button type="button" class="sb-map-cell${activeClass}" data-sync-zone="${idx}">
          <span>📍 ${label}</span>
        </button>
      `;
    }).join("");

    grid.querySelectorAll("[data-sync-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-sync-zone"));
        const chosen = SYNC_ZONES[idx];
        if (!chosen) return;

        syncState.zoneIndex = idx;
        syncState.lat = chosen.lat;
        syncState.lng = chosen.lng;
        syncState.place = isEn() ? chosen.zoneEn : chosen.zoneHi;

        const placeInput = document.getElementById("sbMapPlaceInput");
        if (placeInput) placeInput.value = syncState.place;

        renderZoneButtons();
        applySurveyAndMapLabels();
        setSyncStatus("pinned");
        focusLeafletMap(syncState.lat, syncState.lng, syncState.place, 12);
      });
    });
  }

  function renderSavedSurveyCards() {
    const listEl = document.getElementById("sbMapSavedList");
    if (!listEl) return;

    const records = readSavedSurveys();
    if (!records.length) {
      listEl.innerHTML = `
        <div class="sb-map-record">
          ${escapeHtml(t("अभी कोई सर्वेक्षण रिकॉर्ड सेव नहीं है।", "No survey records saved yet."))}
        </div>
      `;
      return;
    }

    listEl.innerHTML = records
      .slice()
      .reverse()
      .map((item) => {
        const zoneText = isEn()
          ? (item.zoneEn || item.zoneLabel || "-")
          : (item.zoneHi || item.zoneLabel || "-");
        const roleText = isEn()
          ? (item.roleEn || item.roleLabel || "-")
          : (item.roleHi || item.roleLabel || "-");
        const placeText = item.place || "-";
        const noteText = item.note || "-";
        const lat = Number(item.lat);
        const lng = Number(item.lng);
        const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
        const coordLine = hasCoords
          ? `<p>${escapeHtml(t("निर्देशांक:", "Coordinates:"))} ${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E</p>`
          : "";

        return `
          <article class="sb-map-record" ${hasCoords ? `data-lat="${lat}" data-lng="${lng}" data-place="${escapeHtml(placeText)}"` : ""}>
            <strong>${escapeHtml(roleText)}</strong>
            <p>${escapeHtml(t("क्षेत्र:", "Zone:"))} ${escapeHtml(zoneText)}</p>
            <p>${escapeHtml(t("स्थान:", "Place:"))} ${escapeHtml(placeText)}</p>
            ${coordLine}
            <p>${escapeHtml(t("विवरण:", "Note:"))} ${escapeHtml(noteText)}</p>
          </article>
        `;
      })
      .join("");

    listEl.querySelectorAll(".sb-map-record[data-lat][data-lng]").forEach((card) => {
      card.addEventListener("click", () => {
        const lat = Number(card.getAttribute("data-lat"));
        const lng = Number(card.getAttribute("data-lng"));
        const place = card.getAttribute("data-place") || t("सेव किया गया स्थान", "Saved Location");
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          syncState.lat = lat;
          syncState.lng = lng;
          syncState.place = place;
          applySurveyAndMapLabels();
          setSyncStatus("pinned");
          focusLeafletMap(lat, lng, place, 14);
        }
      });
    });
  }

  function focusLeafletMap(lat, lng, labelText, zoom = 14) {
    const mapInstance = window.sbMapInstance || window.sbLeafletMap || window.leafletMap;
    if (!mapInstance || !window.L) return;

    try {
      mapInstance.invalidateSize(true);
      mapInstance.setView([lat, lng], zoom);
      const safePopup = escapeHtml(labelText);
      window.L.popup()
        .setLatLng([lat, lng])
        .setContent(`<strong>${safePopup}</strong><br>${Number(lat).toFixed(4)}° N, ${Number(lng).toFixed(4)}° E`)
        .openOn(mapInstance);
    } catch (_) {}
  }

  function handleSaveSurvey() {
    const zone = SYNC_ZONES[syncState.zoneIndex] || SYNC_ZONES[0];
    const roleSelect = document.getElementById("sbMapRoleSelect");
    const placeInput = document.getElementById("sbMapPlaceInput");
    const noteInput = document.getElementById("sbMapNoteInput");

    const rawRoleValue = roleSelect ? roleSelect.value : "";
    const selectedOptionText = roleSelect && roleSelect.selectedIndex >= 0
      ? roleSelect.options[roleSelect.selectedIndex].text.trim()
      : "";

    const place = (placeInput && placeInput.value.trim()) ||
      syncState.place ||
      t("पिन किया गया स्थान", "Pinned Location");

    const note = (noteInput && noteInput.value.trim()) ||
      t("सर्वेक्षण प्रविष्टि", "Survey entry");

    const existing = readSavedSurveys();
    existing.push({
      zoneHi: zone.zoneHi,
      zoneEn: zone.zoneEn,
      roleHi: selectedOptionText || rawRoleValue || "सर्वेक्षण",
      roleEn: selectedOptionText || rawRoleValue || "Survey",
      place,
      note,
      lat: syncState.lat,
      lng: syncState.lng,
      langWhenSaved: syncState.lang,
      savedAt: new Date().toISOString()
    });
    writeSavedSurveys(existing);

    syncState.place = place;
    if (noteInput) noteInput.value = "";

    renderSavedSurveyCards();
    setSyncStatus("saved");
    speakSynced(
      `${place} के लिए सर्वेक्षण रिकॉर्ड सेव कर दिया गया है।`,
      `Survey record saved for ${place}.`
    );
  }

  function speakSynced(hiText, enText) {
    try {
      if (!("speechSynthesis" in window)) return;
      const msg = isEn() ? enText : hiText;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(msg);
      utter.lang = isEn() ? "en-IN" : "hi-IN";
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  function syncAllLanguageTargets(forcedLang) {
    const nextLang = forcedLang === "en" || forcedLang === "hi"
      ? forcedLang
      : resolveCurrentLanguage();

    syncState.lang = nextLang;

    if (window.SB && typeof window.SB === "object") {
      window.SB.language = nextLang;
    }

    const langSelect = document.getElementById("language");
    if (langSelect && langSelect.value !== nextLang) {
      langSelect.value = nextLang;
    }

    if (typeof window.updateAssistantLanguage === "function") {
      try {
        window.updateAssistantLanguage();
      } catch (_) {}
    }

    applySurveyAndMapLabels();
    renderZoneButtons();
    renderSavedSurveyCards();
  }

  function bindLanguageSyncEvents() {
    const langSelect = document.getElementById("language");
    if (langSelect && !langSelect.dataset.sbLangSyncBound) {
      langSelect.dataset.sbLangSyncBound = "true";
      langSelect.addEventListener("change", (e) => {
        syncAllLanguageTargets(e.target.value);
      });
    }

    document.getElementById("sb-ai-hi")?.addEventListener("click", () => {
      setTimeout(() => syncAllLanguageTargets("hi"), 30);
    });

    document.getElementById("sb-ai-en")?.addEventListener("click", () => {
      setTimeout(() => syncAllLanguageTargets("en"), 30);
    });

    const saveBtn = document.getElementById("sbMapSaveSurveyBtn");
    if (saveBtn && !saveBtn.dataset.sbSyncBound) {
      saveBtn.dataset.sbSyncBound = "true";
      saveBtn.addEventListener("click", handleSaveSurvey);
    }

    document.getElementById("sbMapEdgeBtn")?.addEventListener("click", () => {
      setTimeout(() => {
        syncAllLanguageTargets();
        const mapInstance = window.sbMapInstance || window.sbLeafletMap || window.leafletMap;
        if (mapInstance && typeof mapInstance.invalidateSize === "function") {
          mapInstance.invalidateSize(true);
        }
      }, 150);
    });

    // यदि कोई अन्य कोड भाषा बदलता है तो DOM/चयन पर तुरंत सिंक करें
    document.addEventListener("click", (e) => {
      const target = e.target.closest("button, [role='button'], select");
      if (!target) return;
      if (
        target.id === "language" ||
        target.id === "sb-ai-hi" ||
        target.id === "sb-ai-en" ||
        /hindi|english|हिंदी|अंग्रेज़ी|भाषा|lang/i.test(target.textContent || "")
      ) {
        setTimeout(() => syncAllLanguageTargets(), 60);
      }
    }, true);
  }

  function initLanguageSyncModule() {
    bindLanguageSyncEvents();
    syncAllLanguageTargets();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLanguageSyncModule, { once: true });
  } else {
    initLanguageSyncModule();
  }
})();
