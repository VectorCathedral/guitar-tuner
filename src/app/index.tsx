import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { centsFromTarget, detectPitch } from "../pitch";
import { NOTES } from "../strings";

const IN_TUNE_CENTS = 5;
const MAX_CENTS = 50;
const HOLD_MS = 1000;

// gauge
const GAUGE_H = 250;
const RING = 72;

// headstock drawing (a fixed 350 x 450 canvas, centred on screen)
const LW = 350;
const LH = 450;
const BODY_L = 90;
const BODY_W = 170;
const BODY_H = 400;
const CX = LW / 2;
const ROW_Y = [70, 190, 310];
const LEFT = [2, 1, 0]; // D, A, E from the top
const RIGHT = [3, 4, 5]; // G, B, E from the top
const NUT_OFFSET = [-45, -27, -9, 9, 27, 45];

const BG = "#16191d";
const CARD = "#21252b";
const GREEN = "#19d38a";
const AMBER = "#f5a623";
const GREY = "#3a3f4b";
const MUTED = "#8b92a1";

// Standard tuning, lowest string first. Every note must exist in NOTES.
const STANDARD = ["E2", "A2", "D3", "G3", "B3", "E4"];

// Every note name in the order they appear in strings.ts, lowest note first.
const NOTE_NAMES = NOTES.map((n) => n.name);

const noteToFreq = (note: string) =>
  NOTES.find((n) => n.name === note)?.freq ?? 0;

// Moves a note up or down the list. Stays put at either end.
function shiftNote(note: string, steps: number): string {
  const next = NOTE_NAMES.indexOf(note) + steps;
  if (next < 0 || next >= NOTE_NAMES.length) return note;
  return NOTE_NAMES[next];
}

const letterOf = (note: string) => note.replace(/[0-9]+$/, "");
const octaveOf = (note: string) => note.replace(/^[^0-9]+/, "");

// The octave numbers present in the list, used to group the note picker.
const OCTAVES = Array.from(new Set(NOTES.map((n) => octaveOf(n.name))));

// Which string is closest to the heard pitch. Octave jumps count as almost
// the same note, with a tiny penalty so the right octave wins a tie.
function nearestIndex(freq: number, list: string[]): number {
  let best = 0;
  let bestScore = Infinity;
  list.forEach((n, i) => {
    const f = noteToFreq(n);
    if (f <= 0) return;
    const r = Math.log2(freq / f);
    const score = Math.abs(r - Math.round(r)) + 0.001 * Math.abs(r);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

function SmallArrow({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 52,
        height: 20,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.4 : 1,
      })}
    >
      <Text style={{ color: MUTED, fontSize: 11 }}>{label}</Text>
    </Pressable>
  );
}

export default function Home() {
  const { width } = useWindowDimensions();
  const GW = Math.min(width - 32, 420);
  const TRAVEL = GW / 2 - RING / 2 - 12;

  const [status, setStatus] = useState("Starting microphone...");
  const [pitch, setPitch] = useState<number | null>(null);
  // notes run from the lowest string (index 0) to the highest
  const [notes, setNotes] = useState<string[]>([...STANDARD]);
  const [selected, setSelected] = useState(0);
  const [auto, setAuto] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  // the layout depends on the screen width, which the server doesn't have,
  // so the real screen is only drawn once the page is running in the browser
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const targetNote = notes[selected];
  const targetFreq = noteToFreq(targetNote);
  const stringNumber = notes.length - selected;
  const cents = pitch !== null ? centsFromTarget(pitch, targetFreq) : null;
  const inTune = cents !== null && Math.abs(cents) <= IN_TUNE_CENTS;
  const isStandard = notes.join() === STANDARD.join();

  const offset = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const ripple = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let audioContext: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    const recent: number[] = [];
    let lastHeard = 0;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        audioContext = new AudioContext();
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 4096;
        source.connect(analyser);
        const buffer = new Float32Array(analyser.fftSize);
        setStatus("Listening...");

        timer = setInterval(() => {
          analyser.getFloatTimeDomainData(buffer);
          const p = detectPitch(buffer, audioContext!.sampleRate);
          const now = Date.now();
          if (p !== null) {
            recent.push(p);
            if (recent.length > 5) recent.shift();
            const sorted = [...recent].sort((a, b) => a - b);
            setPitch(sorted[Math.floor(sorted.length / 2)]);
            lastHeard = now;
          } else if (now - lastHeard > HOLD_MS) {
            recent.length = 0;
            setPitch(null);
          }
        }, 100);
      } catch (e) {
        setStatus("Microphone denied");
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (audioContext) audioContext.close();
    };
  }, []);

  // in auto mode, the string closest to what you play becomes the target
  useEffect(() => {
    if (auto && pitch !== null) {
      const n = nearestIndex(pitch, notes);
      if (n !== selected) setSelected(n);
    }
  }, [pitch, auto, notes]);

  useEffect(() => {
    const clamped =
      cents === null ? 0 : Math.max(-MAX_CENTS, Math.min(MAX_CENTS, cents));
    Animated.spring(offset, {
      toValue: (clamped / MAX_CENTS) * TRAVEL,
      friction: 7,
      useNativeDriver: false,
    }).start();
  }, [cents, TRAVEL]);

  useEffect(() => {
    if (!inTune) {
      pulse.setValue(1);
      ripple.setValue(0);
      return;
    }
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.1,
          duration: 450,
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 450,
          useNativeDriver: false,
        }),
      ]),
    );
    const rippleLoop = Animated.loop(
      Animated.timing(ripple, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: false,
      }),
    );
    pulseLoop.start();
    rippleLoop.start();
    return () => {
      pulseLoop.stop();
      rippleLoop.stop();
    };
  }, [inTune]);

  function setNote(index: number, note: string) {
    setNotes(notes.map((n, j) => (j === index ? note : n)));
  }

  function nudge(index: number, steps: number) {
    setNote(index, shiftNote(notes[index], steps));
  }

  function tapString(i: number) {
    if (auto || i !== selected) {
      setAuto(false);
      setSelected(i);
    } else {
      setPickerOpen(true);
    }
  }

  const denied = status.includes("denied");
  let pill = "";
  if (denied) pill = "Microphone blocked. Allow it for this page and reload.";
  else if (cents === null)
    pill = auto
      ? "Play any string to start tuning"
      : "Play string " + stringNumber + " (" + targetNote + ")";
  else if (inTune) pill = "In tune";
  else if (cents < 0) pill = "Tune up ↑";
  else pill = "Tune down ↓";

  const detail =
    cents === null || pitch === null
      ? "Target " + targetNote + " · " + targetFreq.toFixed(1) + " Hz"
      : (cents > 0 ? "+" : "") +
        cents +
        " cents · " +
        pitch.toFixed(1) +
        " Hz heard";

  const ringColor = inTune ? GREEN : cents === null ? GREY : AMBER;
  const flatLit = cents !== null && cents < -IN_TUNE_CENTS;
  const sharpLit = cents !== null && cents > IN_TUNE_CENTS;
  const zoneHalf = (IN_TUNE_CENTS / MAX_CENTS) * TRAVEL + RING / 2;

  const gridV = Array.from({ length: Math.ceil(GW / 40) }, (_, i) => i * 40);
  const gridH = Array.from(
    { length: Math.ceil(GAUGE_H / 40) },
    (_, i) => i * 40,
  );

  // --- headstock drawing ---
  const strings = [0, 1, 2, 3, 4, 5].map((idx) => {
    const isLeft = LEFT.includes(idx);
    const row = (isLeft ? LEFT : RIGHT).indexOf(idx);
    const x1 = isLeft ? BODY_L + 30 : BODY_L + BODY_W - 30;
    const y1 = ROW_Y[row];
    const x2 = CX + NUT_OFFSET[idx];
    const y2 = BODY_H;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    return {
      idx,
      isLeft,
      row,
      x1,
      y1,
      x2,
      len,
      angle: Math.atan2(dy, dx),
      midX: (x1 + x2) / 2,
      midY: (y1 + y2) / 2,
    };
  });

  const noteButton = (idx: number, isLeft: boolean, row: number) => {
    const note = notes[idx];
    const isSel = idx === selected;
    const lit = isSel && inTune;
    return (
      <View
        key={"n" + idx}
        style={{
          position: "absolute",
          left: isLeft ? 0 : LW - 52,
          top: ROW_Y[row] - 46,
          width: 52,
          alignItems: "center",
        }}
      >
        <SmallArrow label="▲" onPress={() => nudge(idx, 1)} />
        <Pressable
          onPress={() => tapString(idx)}
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: lit ? GREEN : isSel ? "#ffffff" : CARD,
            borderWidth: 1,
            borderColor: isSel ? "#ffffff" : GREY,
          }}
        >
          <Text
            style={{
              color: isSel ? BG : "#ffffff",
              fontSize: 20,
              fontWeight: "bold",
              lineHeight: 22,
            }}
          >
            {letterOf(note)}
          </Text>
          <Text
            style={{
              color: isSel ? BG : MUTED,
              fontSize: 9,
              lineHeight: 10,
            }}
          >
            {octaveOf(note)}
          </Text>
        </Pressable>
        <SmallArrow label="▼" onPress={() => nudge(idx, -1)} />
      </View>
    );
  };

  if (!mounted) return <View style={{ flex: 1, backgroundColor: BG }} />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: BG }}
      contentContainerStyle={{
        flexGrow: 1,
        alignItems: "center",
        padding: 16,
        paddingTop: 28,
        paddingBottom: 40,
      }}
    >
      {/* header */}
      <View style={{ width: GW }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#ffffff", fontSize: 34, fontWeight: "bold" }}>
            Tuner
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ color: "#d9dbe6", fontSize: 14, letterSpacing: 1 }}>
              AUTO
            </Text>
            <Switch
              value={auto}
              onValueChange={setAuto}
              trackColor={{ false: GREY, true: GREEN }}
              thumbColor="#ffffff"
            />
          </View>
        </View>
        <Text style={{ color: "#d9dbe6", fontSize: 18, marginTop: 6 }}>
          Guitar 6-string
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            marginTop: 2,
          }}
        >
          <Text style={{ color: isStandard ? MUTED : AMBER, fontSize: 14 }}>
            {isStandard ? "Standard" : "Custom"} ·{" "}
            {notes.map(letterOf).join(" ")}
          </Text>
          {!isStandard && (
            <Pressable
              onPress={() => setNotes([...STANDARD])}
              style={{
                paddingVertical: 3,
                paddingHorizontal: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: GREY,
              }}
            >
              <Text style={{ color: "#ffffff", fontSize: 12 }}>Reset</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* gauge */}
      <View
        style={{
          width: GW,
          height: GAUGE_H,
          marginTop: 18,
          borderRadius: 20,
          backgroundColor: "#1b1f24",
          overflow: "hidden",
        }}
      >
        {gridV.map((x) => (
          <View
            key={"v" + x}
            style={{
              position: "absolute",
              left: x,
              top: 0,
              bottom: 0,
              width: 1,
              backgroundColor: "rgba(255,255,255,0.05)",
            }}
          />
        ))}
        {gridH.map((y) => (
          <View
            key={"h" + y}
            style={{
              position: "absolute",
              top: y,
              left: 0,
              right: 0,
              height: 1,
              backgroundColor: "rgba(255,255,255,0.05)",
            }}
          />
        ))}
        <View
          style={{
            position: "absolute",
            left: GW / 2 - zoneHalf,
            width: zoneHalf * 2,
            top: 0,
            bottom: 0,
            backgroundColor: GREEN,
            opacity: 0.07,
          }}
        />
        <View
          style={{
            position: "absolute",
            left: GW / 2 - 0.5,
            top: 0,
            bottom: 0,
            width: 1,
            backgroundColor: "rgba(255,255,255,0.22)",
          }}
        />
        <Text
          style={{
            position: "absolute",
            left: 18,
            top: 10,
            fontSize: 38,
            color: flatLit ? AMBER : MUTED,
          }}
        >
          ♭
        </Text>
        <Text
          style={{
            position: "absolute",
            right: 18,
            top: 10,
            fontSize: 38,
            color: sharpLit ? AMBER : MUTED,
          }}
        >
          ♯
        </Text>

        <Animated.View
          style={{
            position: "absolute",
            top: 84,
            left: GW / 2 - RING / 2,
            width: RING,
            alignItems: "center",
            transform: [{ translateX: offset }],
          }}
        >
          <Animated.View
            style={{
              position: "absolute",
              width: RING,
              height: RING,
              borderRadius: RING / 2,
              borderWidth: 3,
              borderColor: GREEN,
              opacity: ripple.interpolate({
                inputRange: [0, 1],
                outputRange: [0.6, 0],
              }),
              transform: [
                {
                  scale: ripple.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.5],
                  }),
                },
              ],
            }}
          />
          <Animated.View
            style={{
              width: RING,
              height: RING,
              borderRadius: RING / 2,
              borderWidth: 3,
              borderColor: inTune ? GREEN : "#ffffff",
              backgroundColor: inTune ? GREEN : "transparent",
              alignItems: "center",
              justifyContent: "center",
              opacity: cents === null ? 0.55 : 1,
              transform: [{ scale: pulse }],
            }}
          >
            <Text
              style={{
                color: inTune ? BG : ringColor === AMBER ? AMBER : "#ffffff",
                fontSize: 30,
                fontWeight: "bold",
              }}
            >
              {letterOf(targetNote)}
            </Text>
          </Animated.View>
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: 8,
              borderRightWidth: 8,
              borderTopWidth: 11,
              borderLeftColor: "transparent",
              borderRightColor: "transparent",
              borderTopColor: inTune ? GREEN : "#ffffff",
              opacity: cents === null ? 0.55 : 1,
              marginTop: -1,
            }}
          />
        </Animated.View>

        <View
          style={{
            position: "absolute",
            bottom: 20,
            left: 0,
            right: 0,
            alignItems: "center",
          }}
        >
          <View
            style={{
              paddingVertical: 14,
              paddingHorizontal: 24,
              borderRadius: 28,
              backgroundColor: "#2c3037",
              maxWidth: GW - 32,
            }}
          >
            <Text
              style={{
                color: inTune ? GREEN : "#ffffff",
                fontSize: 18,
                fontWeight: inTune ? "bold" : "normal",
                textAlign: "center",
              }}
            >
              {pill}
            </Text>
          </View>
        </View>
      </View>
      <Text style={{ color: MUTED, fontSize: 13, marginTop: 10 }}>
        {detail}
      </Text>

      {/* headstock */}
      <View style={{ width: LW, height: LH, marginTop: 22 }}>
        <View
          style={{
            position: "absolute",
            left: CX - 50,
            top: BODY_H - 6,
            width: 100,
            height: LH - BODY_H + 6,
            backgroundColor: "#3a2416",
          }}
        />
        <View
          style={{
            position: "absolute",
            left: BODY_L,
            top: 0,
            width: BODY_W,
            height: BODY_H,
            backgroundColor: "#7a3b1d",
            borderTopLeftRadius: 85,
            borderTopRightRadius: 85,
            borderBottomLeftRadius: 14,
            borderBottomRightRadius: 14,
            borderWidth: 2,
            borderColor: "#e8dcc4",
          }}
        />
        <View
          style={{
            position: "absolute",
            left: CX - 50,
            top: BODY_H - 4,
            width: 100,
            height: 6,
            backgroundColor: "#e8dcc4",
          }}
        />

        {strings.map((s) => {
          const isSel = s.idx === selected;
          const color = isSel
            ? inTune
              ? GREEN
              : "#ffffff"
            : "rgba(220,224,230,0.55)";
          return (
            <View key={"s" + s.idx}>
              <View
                style={{
                  position: "absolute",
                  left: s.midX - s.len / 2,
                  top: s.midY - 1,
                  width: s.len,
                  height: isSel ? 3 : 2,
                  backgroundColor: color,
                  transform: [{ rotate: s.angle + "rad" }],
                }}
              />
              <View
                style={{
                  position: "absolute",
                  left: s.x2 - 1,
                  top: BODY_H,
                  width: isSel ? 3 : 2,
                  height: LH - BODY_H,
                  backgroundColor: color,
                }}
              />
              <View
                style={{
                  position: "absolute",
                  left: s.isLeft ? 58 : BODY_L + BODY_W,
                  top: ROW_Y[s.row] - 22,
                  width: 32,
                  height: 44,
                  borderRadius: 10,
                  backgroundColor: "#c9ced6",
                  borderWidth: 1,
                  borderColor: "#eef1f5",
                }}
              />
              <View
                style={{
                  position: "absolute",
                  left: s.x1 - 8,
                  top: ROW_Y[s.row] - 8,
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  backgroundColor: "#d7dbe0",
                  borderWidth: 1,
                  borderColor: "#8b92a1",
                }}
              />
            </View>
          );
        })}

        {LEFT.map((idx, row) => noteButton(idx, true, row))}
        {RIGHT.map((idx, row) => noteButton(idx, false, row))}
      </View>

      <Text
        style={{
          color: MUTED,
          fontSize: 13,
          marginTop: 12,
          textAlign: "center",
          maxWidth: LW,
        }}
      >
        Tap a note to tune it, and tap it again to pick a different note. The
        arrows change it one step at a time.
      </Text>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable
          onPress={() => setPickerOpen(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.7)",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <Pressable
            onPress={() => {}}
            style={{
              width: "100%",
              maxWidth: 360,
              maxHeight: "90%",
              backgroundColor: CARD,
              borderRadius: 16,
              padding: 16,
              borderWidth: 1,
              borderColor: GREY,
            }}
          >
            <Text
              style={{
                color: "#ffffff",
                fontSize: 18,
                fontWeight: "bold",
                marginBottom: 12,
              }}
            >
              Choose a note for string {stringNumber}
            </Text>
            <ScrollView>
              {OCTAVES.map((oct) => (
                <View key={oct} style={{ marginBottom: 14 }}>
                  <Text
                    style={{
                      color: MUTED,
                      fontSize: 12,
                      letterSpacing: 1,
                      marginBottom: 8,
                    }}
                  >
                    OCTAVE {oct}
                  </Text>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                  >
                    {NOTES.filter((n) => octaveOf(n.name) === oct).map((n) => {
                      const isCurrent = n.name === targetNote;
                      return (
                        <Pressable
                          key={n.name}
                          onPress={() => {
                            setNote(selected, n.name);
                            setPickerOpen(false);
                          }}
                          style={{
                            width: 72,
                            height: 44,
                            borderRadius: 10,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: isCurrent ? "#ffffff" : BG,
                            borderWidth: 1,
                            borderColor: isCurrent ? "#ffffff" : GREY,
                          }}
                        >
                          <Text
                            style={{
                              color: isCurrent ? BG : "#ffffff",
                              fontSize: 16,
                              fontWeight: "bold",
                            }}
                          >
                            {n.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
