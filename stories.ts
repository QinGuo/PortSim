import { read, type State } from "./game.ts";

const speakers = ["阿棠 · 早餐铺老板", "老周 · 码头工人", "林岚 · 电力工程师"];
export function voice(day: State) {
  const r = read(day);
  const line = (who: number, words: string) => ({ who: speakers[who], words });
  if (!day.lost && r.lost)
    return line(1, "工牌交回去了。明早不用赶四点的船，我能送女儿去上学了。");
  switch (day.day) {
    case 1:
      return line(
        0,
        "听见第一声汽笛就揭笼。老周那班人，八个肉包，两碗咸豆浆。",
      );
    case 2:
      return line(1, "女儿给我画了张上学的路。她说，爸，你还没走过呢。");
    case 3:
      return line(
        2,
        day.sites[3] >= 0
          ? "增容的电缆接好了。明天再热，港口也不用停。"
          : day.tech === 2
            ? "冷却泵换好了。明天只剩八格电，刚够算力站用。"
            : "明天只剩八格电。趁热浪没到，还来得及给电站增容。",
      );
    case 4:
      return line(
        2,
        day.off[0] && day.sites[0] >= 0
          ? "机房安静下来，隔着两堵墙，我都听见卖豆浆的吆喝了。"
          : day.off[1] && day.sites[1] >= 0
            ? "集市先歇一天。明早送电，得记着把摊位的闸合上。"
            : day.sites[3] >= 0
              ? "新线路撑住了。收工时，手套里能拧出一把水。"
              : "最热的那会儿，我守着电表，等太阳落到吊臂后面。",
      );
    case 5:
      return line(
        0,
        r.lost
          ? r.stores > 2
            ? "夜班的长桌空了。今天有人来取整袋的早餐，说是替楼里邻居带的。"
            : "早上还照旧蒸了八个。到中午，我一个人吃掉了三个。"
          : r.stores > 4
            ? "隔壁也开张了。我把多出来的两只蒸笼借给了他们。"
            : "老周来拿豆浆，问我能不能把明早的肉包捏成小兔子。",
      );
    default:
      return r.lost
        ? line(1, "女儿领我绕了远路。她说这条路能看见海，还能买到阿棠的包子。")
        : line(0, "老周把兔子包揣进怀里，说得赶在女儿进校门前送到。");
  }
}
