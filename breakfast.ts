import { breakfastStreet, type State } from "./game.ts";

export function orderLabel(s: State) {
  const street = breakfastStreet(s);
  return {
    workers: "夜班取餐",
    market: "街坊赶集",
    group: "团购自提",
    residents: "邻里取餐",
    quiet: "暂停营业",
  }[street.crowd];
}

// The fronts are landmarks, not the total: neighbouring stalls can push the
// street beyond four shops. The printed total always comes from the simulation.
export function orderTicket(s: State, forecast = false) {
  const street = breakfastStreet(s);
  const fronts = street.open.map((open, i) => {
    const roof = i === 2 ? "#b6432b" : open ? "#286763" : "#708484";
    return `<g transform="translate(${i * 27} 8)">
      <rect x="1" y="7" width="23" height="24" rx="1" fill="${open ? "#f5b456" : "#65767a"}"/>
      <path d="M4 30V14H21V30M12 14V30" fill="none" stroke="#254952" stroke-width="2"/>
      ${open ? `<path d="M4 24H21V30H4Z" fill="#855238"/><path d="M6 21q3 -6 6 0q3 -6 6 0v2H6Z" fill="#fff6cf"/>`
        : `<path d="M3 14H22V30H3Z" fill="#9da7a1"/><path d="M3 17H22M3 21H22M3 25H22" stroke="#53686c" stroke-width="1.4"/>`}
      <path d="M0 12L3 3H22L25 12V14H0Z" fill="${roof}"/>
      <path d="M8 3L6 14M17 3L19 14" stroke="#fff2d3" stroke-width="3.5"/>
      ${i === 2 ? `<path d="M7 -6H18L12.5 0Z" fill="#b6432b"/>` : ""}
    </g>`;
  }).join("");
  return `<div class="tang-ticket" data-crowd="${street.crowd}">
    <div class="tang-head"><b>阿棠早点 · ${forecast ? "预计取餐" : "取餐单"}</b><span>第 ${Math.min(s.day, 6)} 周</span></div>
    <div class="tang-order">
      <svg aria-hidden="true" viewBox="0 0 107 42">${fronts}</svg>
      <div><strong>第三扇门 · ${orderLabel(s)}</strong>
        <span>${street.lost ? "<s>夜班八个肉包</s>" : "八个肉包，两碗咸豆浆"}${street.lost ? "　撤单" : ""}</span>
      </div>
    </div>
  </div>`;
}
