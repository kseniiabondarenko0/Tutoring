// Original flat illustrations, drawn for this site. currentColor = the lesson's level colour.
const S = (body) => `<svg class="scene" viewBox="0 0 240 160" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const blob = '<circle cx="168" cy="62" r="46" fill="currentColor" opacity=".13" stroke="none"/><path d="M14 142h212"/>';
const person = (x, y = 142) => `<circle cx="${x}" cy="${y - 62}" r="12"/><path d="M${x - 17} ${y}v-24a17 17 0 0 1 34 0v24"/>`;

export const SCENES = {
  talk: S(blob + person(62) + person(178) + '<path d="M84 34h48a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8h-30l-12 11V64h-6a8 8 0 0 1-8-8V42a8 8 0 0 1 8-8z"/><path d="M96 49h28"/>'),
  home: S(blob + '<path d="M48 76l52-44 52 44M60 68v74h80V68M88 142v-34h24v34M70 88h16v14H70zM114 88h16v14h-16z"/><circle cx="190" cy="92" r="22"/><path d="M190 114v28"/>'),
  city: S(blob + '<path d="M34 142V70h36v72M70 142V34h46v108M116 142V88h40v54M168 142V58h40v84"/><path d="M82 50h8M98 50h8M82 70h8M98 70h8M82 90h8M98 90h8M180 76h16M180 96h16M46 88h12M46 108h12M128 106h16"/>'),
  cafe: S(blob + '<path d="M70 84h74v26a30 30 0 0 1-30 30h-14a30 30 0 0 1-30-30zM144 92h10a14 14 0 0 1 0 28h-12M92 62c-8-10 8-14 0-24M114 62c-8-10 8-14 0-24"/>'),
  food: S(blob + '<circle cx="112" cy="102" r="38"/><circle cx="112" cy="102" r="22"/><path d="M52 62v26a10 10 0 0 0 10 10v42M62 62v24M72 62v26a10 10 0 0 1-10 10M172 140V62c14 6 18 30 0 46"/>'),
  travel: S(blob + '<path d="M36 82l150-34c12-3 18 10 6 16l-40 16-30 50-14 3 8-43-34 9-16 14-11 3 9-24z"/><path d="M38 34h34M30 48h22"/>'),
  work: S(blob + '<rect x="48" y="62" width="110" height="70" rx="8"/><path d="M84 62V48a8 8 0 0 1 8-8h22a8 8 0 0 1 8 8v14M48 90h110M96 90v10h14V90"/><path d="M180 142v-40h30M195 102V72l-18-12"/>'),
  school: S(blob + '<rect x="42" y="30" width="126" height="76" rx="6"/><path d="M60 52h46M60 70h72M60 88h30M105 106v36M76 142h58"/>' + person(198)),
  health: S(blob + '<path d="M112 132S62 102 62 68a26 26 0 0 1 50-10 26 26 0 0 1 50 10c0 34-50 64-50 64z"/><path d="M76 86h20l8-16 14 32 8-16h22"/>'),
  nature: S(blob + '<path d="M20 142l52-74 30 42 24-32 54 64"/><circle cx="180" cy="46" r="16"/><path d="M196 142v-26M196 82l-18 34h36z"/>'),
  weather: S(blob + '<circle cx="90" cy="60" r="20"/><path d="M90 24v8M54 60h8M64 34l6 6M116 34l-6 6"/><path d="M96 108a22 22 0 0 1 4-44 30 30 0 0 1 56 8 18 18 0 0 1 0 36zM108 122l-6 14M132 122l-6 14M156 122l-6 14"/>'),
  money: S(blob + '<rect x="46" y="56" width="120" height="68" rx="8"/><circle cx="106" cy="90" r="19"/><path d="M60 72h8M144 108h8"/><circle cx="188" cy="122" r="18"/><circle cx="196" cy="96" r="18"/>'),
  tech: S(blob + '<rect x="50" y="42" width="120" height="80" rx="8"/><path d="M30 136h160l-20-14H50zM88 68l-16 14 16 14M132 68l16 14-16 14M118 62l-16 40"/>'),
  time: S(blob + '<circle cx="110" cy="84" r="52"/><path d="M110 50v34l24 16M110 40v-12M96 28h28M182 58l14-10M188 80h18"/>'),
  idea: S(blob + '<path d="M90 108c-14-10-22-22-22-38a42 42 0 0 1 84 0c0 16-8 28-22 38v12H90zM92 132h36M98 142h24M110 108V82l-12-10M110 82l12-10M40 44l12 8M180 44l-12 8M110 12v10"/>'),
  news: S(blob + '<path d="M46 36h116v96a10 10 0 0 0 10 10H58a12 12 0 0 1-12-12zM162 64h28v68a10 10 0 0 1-18 8"/><path d="M62 54h82M62 74h34v30H62zM110 76h34M110 90h34M110 104h34M62 122h82"/>'),
  letter: S(blob + '<rect x="42" y="56" width="124" height="80" rx="6"/><path d="M42 62l62 44 62-44M182 34l20 20-52 52-24 6 6-24z"/>'),
  people: S(blob + person(56) + person(120, 130) + person(184) + '<path d="M84 46h72"/>'),
  music: S(blob + '<path d="M50 100V88a60 60 0 0 1 120 0v12"/><rect x="42" y="96" width="24" height="40" rx="10"/><rect x="154" y="96" width="24" height="40" rx="10"/><path d="M92 112v8M106 98v36M120 106v20M134 114v4"/>'),
  shop: S(blob + '<path d="M52 66h116l-8 76H60zM84 82V52a26 26 0 0 1 52 0v30M186 70l20 20-20 20-20-20z"/>'),
};
export const scene = (name) => SCENES[name] || SCENES.idea;
