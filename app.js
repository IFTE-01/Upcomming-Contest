import { inject } from '@vercel/analytics';

// Initialize Vercel Analytics
inject();

let contest_info = [];
let index = 0;
let searchQuery = "";
let selectedPlatform = "All";
let sortBy = "time";
let copiedIndex = null;

const username = import.meta.env.VITE_CLIST_USERNAME;
const api = import.meta.env.VITE_CLIST_API_KEY;

function parseUTC(dateStr) {
    if (!dateStr) return new Date();
    let cleanStr = dateStr.trim();
    if (!cleanStr.includes("T") && cleanStr.includes(" ")) {
        cleanStr = cleanStr.replace(" ", "T");
    }
    if (!cleanStr.endsWith("Z") && !cleanStr.includes("+") && !/-\d{2}:?\d{2}$/.test(cleanStr)) {
        cleanStr += "Z";
    }
    return new Date(cleanStr);
}

function isUpcoming(x) { 
    const contestTime = parseUTC(x).getTime();
    const nowTime = Date.now();
    return contestTime >= nowTime;
}

function durationHM(x) {
    x /= 60;
    let h, m;
    m = x % 60;
    x -= (x % 60);
    h = x / 60; 
    if (m != 0) return h + ':' + (m < 10 ? '0' + m : m);
    else return h + ":00";
}

function formatDateTimeBD(dt) {
    const utcDate = parseUTC(dt);
    const bdDate = new Date(utcDate.getTime() + 6 * 60 * 60 * 1000); 
    
    let h = bdDate.getUTCHours();
    let m = bdDate.getUTCMinutes();
    const ampm = h >= 12 ? "PM" : "AM";

    h = h % 12;
    if (h === 0) h = 12;

    m = m.toString().padStart(2, "0");

    const time12 = `${h}:${m} ${ampm}`; 
    const day = bdDate.getUTCDate();
    const month = bdDate.toLocaleString("en-US", { month: "short", timeZone: "UTC" }); 
    const year = bdDate.getUTCFullYear();

    return `${day} ${month} ${year} - ${time12}`;
}

function sorting() {
    for (let i = 0; i < index; i++) {
        for (let j = i + 1; j < index; j++) {
            if ((parseUTC(contest_info[i][1])) > (parseUTC(contest_info[j][1]))) {
                let box = contest_info[i];
                contest_info[i] = contest_info[j];
                contest_info[j] = box;
            }
        }
    }
}

function getCountdown(startStr) {
    const contestTime = parseUTC(startStr).getTime();
    const nowTime = Date.now();
    const diff = contestTime - nowTime;

    if (diff <= 0) return { text: "LIVE", isLive: true };

    const secs = Math.floor(diff / 1000);
    const mins = Math.floor(secs / 60);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);

    const rHours = hours % 24;
    const rMins = mins % 60;
    const rSecs = secs % 60;

    if (days > 0) return { text: `${days}d ${rHours}h ${rMins}m`, isLive: false };
    if (rHours > 0) return { text: `${rHours}h ${rMins}m ${rSecs}s`, isLive: false };
    return { text: `${rMins}m ${rSecs}s`, isLive: false };
}

// Fallback sample contests
const fallbackSampleContests = [
  {
    id: "cf193",
    event: "Educational Codeforces Round 193 (Rated for Div. 2)",
    start: new Date(Date.now() + 5 * 3600 * 1000 + 8 * 60 * 1000).toISOString(),
    duration: 7200,
    href: "https://codeforces.com/contests",
    resource: { name: "codeforces.com" }
  },
  {
    id: "ac470",
    event: "JPRS Programming Contest 2026#2 (AtCoder Beginner Contest 470)",
    start: new Date(Date.now() + 26 * 3600 * 1000 + 33 * 60 * 1000).toISOString(),
    duration: 6000,
    href: "https://atcoder.jp/contests",
    resource: { name: "atcoder.jp" }
  },
  {
    id: "lc_bi",
    event: "LeetCode Biweekly Contest 152",
    start: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
    duration: 5400,
    href: "https://leetcode.com/contest",
    resource: { name: "leetcode.com" }
  },
  {
    id: "cc_start",
    event: "CodeChef Starters 175 (Rated)",
    start: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
    duration: 7200,
    href: "https://www.codechef.com/contests",
    resource: { name: "codechef.com" }
  }
];

async function getContests() {
    const errorBox = document.getElementById('error_box');
    if (errorBox) errorBox.classList.add('hidden');

    let contests = [];

    try {
        const res = await fetch("/api/contests");
        if (!res.ok) throw new Error("Proxy fetch failed");
        const data = await res.json();
        contests = data.data?.objects || data.objects || [];
        if (contests.length === 0) throw new Error("No contests");
    } catch (err) {
        try {
            if (!username || !api) throw new Error("Missing Clist credentials");
            const nowIso = new Date().toISOString();
            const url = `https://clist.by/api/v4/contest/?limit=500&username=${username}&api_key=${api}&start__gte=${encodeURIComponent(nowIso)}&order_by=start`;
            const res = await fetch(url);
            if (!res.ok) throw new Error("Direct fetch failed");
            const data = await res.json();
            contests = data.objects || [];
            if (contests.length === 0) throw new Error("No direct contests");
        } catch (e) {
            console.warn("Using sample fallback data:", e);
            contests = fallbackSampleContests;
        }
    }

    index = 0;
    contest_info = [];

    contests.forEach(contest => { 
        if (!contest || !contest.start) return;

        const box = (contest.event || "").toLowerCase();  
        const href = contest.href || "";
        const hrefLower = href.toLowerCase();

        if (isUpcoming(contest.start) && 
            (hrefLower.includes("codeforces") ||
             box.includes("atcoder beginner") ||
             (hrefLower.includes("codechef") && box.includes("starter")) ||
             hrefLower.includes("leetcode"))) {
                
            contest_info[index] = [
                contest.id,
                contest.start,
                contest.event || "Untitled Contest",
                href,
                contest.resource?.name || contest.resource || "",
                contest.duration
            ];
            index++;
        }
    });

    console.log("Matched contests index :", index); 
    sorting();
    renderAll();
}

function renderAll() {
    let filteredList = [];

    for (let i = 0; i < index; i++) {
        let href = (contest_info[i][3] || "").toLowerCase();
        let eventName = contest_info[i][2];
        let platformName = "Other";

        if (href.includes("codeforces")) platformName = "Codeforces";
        else if (href.includes("atcoder")) platformName = "Atcoder";
        else if (href.includes("leetcode")) platformName = "Leetcode";
        else if (href.includes("codechef")) platformName = "Codechef";

        if (selectedPlatform !== "All" && platformName.toLowerCase() !== selectedPlatform.toLowerCase()) {
            continue;
        }

        if (searchQuery.trim() !== "") {
            const q = searchQuery.toLowerCase();
            if (!eventName.toLowerCase().includes(q) && !platformName.toLowerCase().includes(q)) {
                continue;
            }
        }

        filteredList.push({
            data: contest_info[i],
            platform: platformName,
            originalIndex: i
        });
    }

    if (sortBy === "duration") {
        filteredList.sort((a, b) => a.data[5] - b.data[5]);
    }

    renderHeroCard(filteredList);
    renderInsights();
    renderPlatformChips();
    showcard(filteredList);
}

// RENDER TOP-LEFT HERO CARD (Path updated to /photo/image_iiuc.jpg)
function renderHeroCard(filteredList) {
    const heroEl = document.getElementById('hero_card');
    if (!heroEl) return;
    const heroContest = filteredList[0];

    if (!heroContest) {
        heroEl.innerHTML = `<p class="text-slate-500 text-xs py-8">NO UPCOMING CONTESTS FOUND.</p>`;
        return;
    }

    const cData = heroContest.data;
    const platform = heroContest.platform;
    const countdown = getCountdown(cData[1]);

    let logo = "/photo/image1.png";
    let badgeClass = "bg-sky-500/20 text-sky-400 border-sky-500/40";
    let barColor = "bg-sky-400";

    if (platform === "Atcoder") {
        logo = "/photo/image2.png";
        badgeClass = "bg-red-500/20 text-red-400 border-red-500/40";
        barColor = "bg-red-500";
    } else if (platform === "Leetcode") {
        logo = "/photo/image3.png";
        badgeClass = "bg-amber-500/20 text-amber-400 border-amber-500/40";
        barColor = "bg-amber-400";
    } else if (platform === "Codechef") {
        logo = "/photo/image4.jpg";
        badgeClass = "bg-slate-500/20 text-slate-300 border-slate-500/40";
        barColor = "bg-slate-400";
    }

    heroEl.innerHTML = `
        <!-- image_iiuc.jpg CARD BACKGROUND (Served from public/photo/) -->
        <div class="absolute inset-0 bg-cover bg-center opacity-30 pointer-events-none" style="background-image: url('/photo/image_iiuc.jpg');"></div>
        
        <!-- Dark Overlay -->
        <div class="absolute inset-0 bg-[#0a101d]/2 pointer-events-none"></div>

        <!-- Left Accent Bar -->
        <div class="absolute left-0 top-0 bottom-0 w-1 ${barColor} z-10"></div>
        
        <!-- Top-Left Card Content -->
        <div class="relative z-10">
            <div class="flex justify-between items-start gap-4">
                <div>
                    <span class="inline-flex items-center gap-1.5 px-2 py-0.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded text-[9px] font-bold uppercase tracking-widest">
                        ⏱ NEXT CONTEST
                    </span>
                    <h2 class="text-xl sm:text-2xl font-black text-white tracking-tight mt-3">
                        ${cData[2]}
                    </h2>
                    <div class="text-slate-400 text-xs mt-2 flex items-center gap-2">
                        PLATFORM: <span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${badgeClass}">${platform}</span>
                    </div>
                </div>
                <div class="p-2 bg-[#0f182a]/90 border border-[#1b2b48] rounded backdrop-blur-sm">
                    <img src="${logo}" class="w-8 h-8 object-contain rounded" onerror="this.style.display='none'">
                </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-5 border-t border-[#16233b]/80 font-mono">
                <div>
                    <span class="text-[9px] text-slate-500 font-bold uppercase block tracking-wider">STARTS IN</span>
                    <span class="text-white font-bold text-sm flex items-center gap-1.5 mt-1">
                        <span class="w-2 h-2 rounded-full ${countdown.isLive ? 'bg-red-500 animate-pulse' : 'bg-emerald-400 animate-pulse'}"></span>
                        ${countdown.text}
                    </span>
                </div>
                <div>
                    <span class="text-[9px] text-slate-500 font-bold uppercase block tracking-wider">STARTING TIME</span>
                    <span class="text-slate-300 font-bold text-xs mt-1 block">
                        ${formatDateTimeBD(cData[1])}
                    </span>
                </div>
                <div>
                    <span class="text-[9px] text-slate-500 font-bold uppercase block tracking-wider">DURATION</span>
                    <span class="text-slate-300 font-bold text-xs block mt-1">
                        ${durationHM(cData[5])} hrs
                    </span>
                </div>
            </div>

            <div class="flex flex-wrap gap-3 mt-6">
                <a href="${cData[3]}" target="_blank" rel="noopener noreferrer" class="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-[#060a12] font-extrabold text-[11px] uppercase tracking-wider px-6 py-2.5 rounded transition shadow-md">
                    REGISTER ↗
                </a>
                <button onclick="copy_func(this, ${heroContest.originalIndex})" class="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-[#0f182a]/90 hover:bg-[#16233b] text-slate-300 border border-[#1b2b48] text-[11px] font-bold uppercase tracking-wider px-5 py-2.5 rounded transition cursor-pointer backdrop-blur-sm">
                    ${copiedIndex === heroContest.originalIndex ? '✓ COPIED' : '📋 COPY DETAILS'}
                </button>
            </div>
        </div>
    `;
}

function renderInsights() {
    const cardEl = document.getElementById('insights_card');
    if (!cardEl) return;
    
    let cf = 0, lc = 0, ac = 0, cc = 0;
    for (let i = 0; i < index; i++) {
        let href = (contest_info[i][3] || "").toLowerCase();
        if (href.includes("codeforces")) cf++;
        else if (href.includes("leetcode")) lc++;
        else if (href.includes("atcoder")) ac++;
        else if (href.includes("codechef")) cc++;
    }

    cardEl.innerHTML = `
        <div>
            <h3 class="font-black text-white flex items-center gap-2 uppercase text-xs tracking-wider">
                📈 PLATFORM INSIGHTS
            </h3>
            <p class="text-[10px] text-slate-500 mt-0.5">Distribution of filtered upcoming events</p>
            
            <div class="space-y-2.5 mt-5 text-xs">
                <div class="flex items-center justify-between">
                    <span class="flex items-center gap-2 text-slate-300 font-bold">
                        <span class="w-2 h-2 rounded-xs bg-sky-400"></span> Codeforces
                    </span>
                    <span class="font-bold text-white">${cf} events</span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="flex items-center gap-2 text-slate-300 font-bold">
                        <span class="w-2 h-2 rounded-xs bg-amber-400"></span> LeetCode
                    </span>
                    <span class="font-bold text-white">${lc} events</span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="flex items-center gap-2 text-slate-300 font-bold">
                        <span class="w-2 h-2 rounded-xs bg-red-500"></span> AtCoder Beginner
                    </span>
                    <span class="font-bold text-white">${ac} events</span>
                </div>
                <div class="flex items-center justify-between">
                    <span class="flex items-center gap-2 text-slate-300 font-bold">
                        <span class="w-2 h-2 rounded-xs bg-slate-400"></span> CodeChef Starters
                    </span>
                    <span class="font-bold text-white">${cc} events</span>
                </div>
            </div>
        </div>

        <div class="pt-4 border-t border-[#16233b] mt-4 flex justify-between items-center text-xs">
            <span class="text-slate-500 uppercase tracking-wider font-bold text-[10px]">TOTAL TRACKS</span>
            <span class="font-black text-sm text-white bg-[#0f182a] border border-[#1b2b48] px-3 py-1 rounded">
                ${index}
            </span>
        </div>
    `;
}

function renderPlatformChips() {
    const chipsEl = document.getElementById('platform_chips');
    if (!chipsEl) return;
    
    let cf = 0, lc = 0, ac = 0, cc = 0;
    for (let i = 0; i < index; i++) {
        let href = (contest_info[i][3] || "").toLowerCase();
        if (href.includes("codeforces")) cf++;
        else if (href.includes("leetcode")) lc++;
        else if (href.includes("atcoder")) ac++;
        else if (href.includes("codechef")) cc++;
    }

    const platforms = [
        { id: "All", label: "ALL", count: index },
        { id: "Codeforces", label: "CODEFORCES", count: cf },
        { id: "LeetCode", label: "LEETCODE", count: lc },
        { id: "AtCoder", label: "ATCODER", count: ac },
        { id: "CodeChef", label: "CODECHEF", count: cc },
    ];

    chipsEl.innerHTML = `
        <span class="text-[10px] text-slate-500 font-bold shrink-0 uppercase tracking-widest mr-2">PLATFORMS</span>
        ${platforms.map(p => `
            <button onclick="setPlatform('${p.id}')" class="px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition flex items-center gap-2 cursor-pointer border ${
                selectedPlatform.toLowerCase() === p.id.toLowerCase() 
                    ? 'bg-cyan-400 text-[#060a12] border-cyan-400 font-black' 
                    : 'bg-[#0f182a] hover:bg-[#16233b] text-slate-300 border-[#1b2b48]'
            }">
                ${p.label}
                <span class="inline-flex items-center justify-center rounded px-1.5 py-0.5 text-[9px] font-bold ${
                    selectedPlatform.toLowerCase() === p.id.toLowerCase() ? 'bg-cyan-900/40 text-cyan-200' : 'bg-[#1b2b48] text-slate-300'
                }">
                    ${p.count}
                </span>
            </button>
        `).join('')}
    `;
}

function showcard(filteredList) {
    const details = document.getElementById('contest_card');
    if (!details) return;
    details.innerHTML = '';  

    if (filteredList.length === 0) {
        details.innerHTML = `
            <div class="col-span-full text-center py-16 bg-[#0a101d] border border-[#16233b] rounded">
                <h3 class="font-bold text-sm text-white uppercase tracking-tight">NO CONTESTS MATCHED</h3>
            </div>`;
        return;
    }

    filteredList.forEach(item => {
        const i = item.originalIndex;
        const href = (contest_info[i][3] || "").toLowerCase();
        let logo = "/photo/image1.png";
        let contestName = "Other";
        let badgeClass = "bg-sky-500/20 text-sky-400 border-sky-500/40";
        let barColor = "bg-sky-400";

        if (href.includes("codeforces")) {
            logo = "/photo/image1.png";
            contestName = "Codeforces";
            badgeClass = "bg-sky-500/20 text-sky-400 border-sky-500/40";
            barColor = "bg-sky-400";
        } else if (href.includes("atcoder")) {
            logo = "/photo/image2.png";
            contestName = "Atcoder";
            badgeClass = "bg-red-500/20 text-red-400 border-red-500/40";
            barColor = "bg-red-500";
        } else if (href.includes("leetcode")) {
            logo = "/photo/image3.png";
            contestName = "Leetcode";
            badgeClass = "bg-amber-500/20 text-amber-400 border-amber-500/40";
            barColor = "bg-amber-400";
        } else if (href.includes("codechef")) {
            logo = "/photo/image4.jpg";
            contestName = "Codechef";
            badgeClass = "bg-slate-500/20 text-slate-300 border-slate-500/40";
            barColor = "bg-slate-400";
        }

        const countdown = getCountdown(contest_info[i][1]);

        const div = document.createElement('div'); 
        div.className = "group relative overflow-hidden bg-[#0a101d]/90 hover:bg-[#0f172a] border border-[#16233b] hover:border-cyan-400/50 p-5 rounded flex flex-col justify-between transition shadow-md backdrop-blur-sm";

        div.innerHTML = `
            <div class="absolute left-0 top-0 bottom-0 w-1 ${barColor}"></div>

            <div>
                <div class="flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2">
                        <img src="${logo}" class="w-7 h-7 object-contain rounded p-1 bg-[#0f182a] border border-[#1b2b48]" onerror="this.style.display='none'">
                        <span class="rounded text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 border ${badgeClass}">
                            ${contestName}
                        </span>
                    </div>

                    <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                        countdown.isLive 
                            ? 'bg-red-950/40 text-red-400 border-red-900/50' 
                            : 'bg-[#0f182a] text-slate-300 border-[#1b2b48]'
                    }">
                        <span class="w-1.5 h-1.5 rounded-full ${countdown.isLive ? 'bg-red-500 animate-pulse' : 'bg-slate-500'}"></span>
                        ${countdown.text}
                    </span>
                </div>

                <div class="mt-4">
                    <h4 class="text-sm font-black text-white group-hover:text-cyan-400 leading-snug line-clamp-2 min-h-[2.5rem] transition">
                        ${contest_info[i][2]}
                    </h4>
                    
                    <div class="copy_part mt-4 space-y-2 bg-[#0f182a] border border-[#1b2b48] p-3 rounded text-xs text-slate-300">
                        <div class="flex flex-col gap-0.5">
                            <span class="text-[9px] uppercase font-bold tracking-wider text-slate-500">STARTING TIME</span>
                            <span class="text-slate-100 font-bold mt-0.5">${formatDateTimeBD(contest_info[i][1])}</span>
                        </div>

                        <div class="flex items-center justify-between pt-2 border-t border-[#1b2b48] text-[11px]">
                            <span class="text-[9px] uppercase font-bold tracking-wider text-slate-500">DURATION</span>
                            <span class="text-slate-100 font-bold">🕒 ${durationHM(contest_info[i][5])} hrs</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="flex gap-2 pt-4 mt-4 border-t border-[#16233b]">
                <a href="${contest_info[i][3]}" target="_blank" rel="noopener noreferrer" class="flex-1 inline-flex items-center justify-center gap-1 px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-[#060a12] rounded text-[11px] font-extrabold uppercase tracking-wider transition">
                    REGISTER ↗
                </a>
                <button onclick="copy_func(this, ${i})" class="p-2 bg-[#0f182a] hover:bg-[#16233b] text-slate-400 hover:text-white border border-[#1b2b48] rounded transition cursor-pointer">
                    ${copiedIndex === i ? '✓' : '📋'}
                </button>
            </div>
        `;
        details.appendChild(div);
    });
}

window.copy_func = function(btn, i) {
    if (i !== undefined && contest_info[i]) {
        const href = (contest_info[i][3] || "").toLowerCase();
        const textToCopy = `🏆 Contest: ${contest_info[i][2]}
Platform: ${href.includes("codeforces") ? "Codeforces" : href.includes("atcoder") ? "AtCoder" : href.includes("leetcode") ? "LeetCode" : "CodeChef"}
Starting Time: ${formatDateTimeBD(contest_info[i][1])}
Duration: ${durationHM(contest_info[i][5])} hrs
Link: ${contest_info[i][3]}`;

        navigator.clipboard.writeText(textToCopy);
        copiedIndex = i;
        renderAll();
        setTimeout(() => {
            copiedIndex = null;
            renderAll();
        }, 1500);
    }
};

window.setPlatform = function(platform) {
    selectedPlatform = platform;
    renderAll();
};

function setupListeners() {
    const searchInput = document.getElementById('search_input');
    const clearBtn = document.getElementById('clear_search');
    const sortTimeBtn = document.getElementById('sort_time');
    const sortDurationBtn = document.getElementById('sort_duration');

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value;
            if (clearBtn) clearBtn.classList.toggle('hidden', searchQuery === '');
            renderAll();
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            searchQuery = "";
            if (searchInput) searchInput.value = "";
            clearBtn.classList.add('hidden');
            renderAll();
        });
    }

    if (sortTimeBtn) {
        sortTimeBtn.addEventListener('click', () => {
            sortBy = "time";
            sortTimeBtn.className = "flex-1 sm:flex-none px-4 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-cyan-400 text-[#060a12] cursor-pointer";
            if (sortDurationBtn) sortDurationBtn.className = "flex-1 sm:flex-none px-4 py-1 rounded text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white cursor-pointer";
            renderAll();
        });
    }

    if (sortDurationBtn) {
        sortDurationBtn.addEventListener('click', () => {
            sortBy = "duration";
            sortDurationBtn.className = "flex-1 sm:flex-none px-4 py-1 rounded text-[10px] font-bold uppercase tracking-wider bg-cyan-400 text-[#060a12] cursor-pointer";
            if (sortTimeBtn) sortTimeBtn.className = "flex-1 sm:flex-none px-4 py-1 rounded text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white cursor-pointer";
            renderAll();
        });
    }

    const retryBtn = document.getElementById('retry_btn');
    if (retryBtn) retryBtn.addEventListener('click', getContests);
}

function startClocks() {
    setInterval(() => {
        const liveClock = document.getElementById('live_clock');
        if (liveClock) {
            liveClock.innerText = new Date().toLocaleTimeString("en-US", {
                timeZone: "Asia/Dhaka",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true
            });
        }
        renderAll();
    }, 1000);
}

async function main() {
    setupListeners();
    startClocks();
    await getContests();
}

main();
