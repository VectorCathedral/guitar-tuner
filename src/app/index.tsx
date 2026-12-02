import { detectPitch } from "../pitch";

import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

export default function () {
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });

  //Memory States
  const [status, setStatus] = useState("Checking Microphone...");
  const [level, setLevel] = useState(-160);
  const [pitch, setPitch] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const result = await AudioModule.requestRecordingPermissionsAsync();
      if (!result.granted) {
        setStatus("Microphone denied");
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setStatus("Listening...");
    })();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const state = recorder.getStatus();
      if (state.metering !== undefined) {
        setLevel(Math.round(state.metering));
      }
    }, 100);
  }, []);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let audioContext: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    (async () => {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);
      const buffer = new Float32Array(analyser.fftSize);

      timer = setInterval(() => {
        analyser.getFloatTimeDomainData(buffer);
        setPitch(detectPitch(buffer, audioContext!.sampleRate));
      }, 100);
    })();

    return () => {
      if (timer) clearInterval(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (audioContext) audioContext.close();
    };
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <Text style={{ fontSize: 24 }}>{status}</Text>
      <Text style={{ fontSize: 24 }}>{level}</Text>
      <Text>Pitch :{pitch ? pitch.toFixed(1) + "Hz" : "--"}</Text>
    </View>
  );
}
