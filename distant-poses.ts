export interface DistantCityPose {
  cityIdx: number;
  name: string;
  landmark: string;
  focus: [number, number, number];
  yaw: number;
  zoom: number;
}

export const DISTANT_CITY_POSES: readonly [
  DistantCityPose,
  DistantCityPose,
  DistantCityPose,
] = [
  {
    cityIdx: 0,
    name: "北辰城",
    landmark: "敲钟尖塔与十二座冷却塔",
    focus: [-25.5, 1.4, -27.2],
    yaw: 0.72,
    zoom: 1.26,
  },
  {
    cityIdx: 1,
    name: "星河洲",
    landmark: "岛链与莫比乌斯竞价塔",
    focus: [25.6, 1.25, -23.0],
    yaw: 0.58,
    zoom: 1.32,
  },
  {
    cityIdx: 2,
    name: "晴沙港",
    landmark: "暖红色垂直瀑布塔",
    focus: [29.8, 1.4, 5.8],
    yaw: 0.68,
    zoom: 1.28,
  },
];
