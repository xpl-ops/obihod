// Где на снимках стоят вещи: доли от ширины и высоты кадра. Записывает студия после съёмки.
export const SCENES = {
  room: {
    w: 2200, h: 1240,
    spots: [
      { id: "stopka", x: 0.0857, y: 0.7164 }, { id: "para", x: 0.2125, y: 0.7253 }, { id: "shaiba", x: 0.3332, y: 0.726 }, { id: "nosik", x: 0.5066, y: 0.6804 },
      { id: "kupol", x: 0.6843, y: 0.6 }, { id: "brusok", x: 0.8382, y: 0.6826 }, { id: "rebro", x: 0.9385, y: 0.6475 }, { id: "polden", x: 0.795, y: 0.2897 }, { id: "kolokol", x: 0.5683, y: 0.2069 },
    ],
    lamp: { x: 0.6062, y: 0.4409, w: 0.1627, h: 0.1185 },
  },
  roomTall: {
    w: 1000, h: 1900,
    spots: [{ id: "kupol", x: 0.3504, y: 0.5942 }, { id: "para", x: 0.7695, y: 0.7006 }, { id: "shaiba", x: 0.0876, y: 0.7008 }],
    lamp: { x: 0.1504, y: 0.4602, w: 0.4128, h: 0.1003 },
  },
  family: {
    w: 2400, h: 640,
    spots: [
      { id: "trojka", x: 0.0876 }, { id: "etazhi", x: 0.209 }, { id: "kupol", x: 0.3201 }, { id: "rebro", x: 0.4066 }, { id: "brusok", x: 0.4983 },
      { id: "nosik", x: 0.6202 }, { id: "luna", x: 0.7122 }, { id: "stopka", x: 0.7829 }, { id: "shaiba", x: 0.8498 }, { id: "para", x: 0.9306 },
    ],
  },
};
