import { breakfastStreet, type State } from "./game.ts";

const speakers = ["阿棠 · 早餐铺老板", "老周 · 码头工人", "林岚 · 电力工程师"];
export function voice(day: State) {
  const r = breakfastStreet(day);
  const line = (who: number, words: string, voiceId: number) => ({
    who: speakers[who],
    words,
    voiceId,
  });
  if (r.firstShiftLoss && day.day !== 6)
    return line(1, "工牌交回去了。明早不用赶四点的船，我能送女儿去上学了。", 200);
  switch (day.day) {
    case 1:
      return line(
        0,
        "听见第一声汽笛就揭笼。老周那班人，八个肉包，两碗咸豆浆。",
        201,
      );
    case 2:
      return line(1, "女儿给我画了张上学的路。她说，爸，你还没走过呢。", 202);
    case 3:
      return day.sites[3] >= 0
        ? line(2, "增容的电缆接好了。下周再热，港口也不用停。", 203)
        : day.tech === 2
          ? line(2, "冷却泵换好了。下周只剩八格电，刚够算力站用。", 204)
          : line(2, "下周只剩八格电。趁热浪没到，还来得及给电站增容。", 205);
    case 4:
      return day.off[0] && day.sites[0] >= 0
        ? line(2, "机房安静下来，隔着两堵墙，我都听见卖豆浆的吆喝了。", 206)
        : day.off[1] && day.sites[1] >= 0
          ? line(2, "集市先歇一周。下周送电，得记着把摊位的闸合上。", 207)
          : day.sites[3] >= 0
            ? line(2, "新线路撑住了。收工时，手套里能拧出一把水。", 208)
            : line(2, "最热的那会儿，我守着电表，等太阳落到吊臂后面。", 209);
    case 5:
      return r.lost
        ? r.stores > 2
          ? line(0, "夜班的长桌空了。今天有人来取整袋的早餐，说是替楼里邻居带的。", 210)
          : line(0, "长桌空了。我把蒸笼收了，卷帘门上还贴着老周那班的单子。", 211)
        : r.stores > 4
          ? line(0, "隔壁也开张了。我把多出来的两只蒸笼借给了他们。", 212)
          : line(0, "老周来拿豆浆，问我能不能把明早的肉包捏成小兔子。", 213);
    default:
      if (!r.lost)
        return line(0, "老周把兔子包揣进怀里，说得赶在女儿进校门前送到。", 214);
      if (!r.tangOpen)
        return line(1, "女儿领我绕到阿棠铺前。卷帘门没开，小满踮着脚，在上面画了一只兔子。", 215);
      if (r.crowd === "group")
        return line(0, "楼里的团购单到了。老周那桌没人坐，我就把一袋袋早饭排在那儿。", 216);
      return r.crowd === "market"
        ? line(0, "老周那桌还空着。今早，赶集的街坊挎着篮子，一人替一层楼捎早饭。", 217)
        : line(0, "老周那桌还空着。住在机房旁的街坊来订早饭，我又能揭笼了。", 218);
  }
}
