import { useState } from "react";
import { AudioStreamer } from "./audioStreamer";

interface AudioRecorderProps {
  serverUrl: string;
}

export default function AudioRecorder({ serverUrl }: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [streamer, setStreamer] = useState<AudioStreamer | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleStart = async () => {
    try {
      setError(null);

      const newStreamer = new AudioStreamer({
        serverUrl,
        sampleRate: 16000,
        channels: 1,
        bitsPerSample: 16,
      });

      await newStreamer.start();
      setStreamer(newStreamer);
      setIsRecording(true);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to start recording";
      setError(errorMessage);
      console.error(err);
    }
  };

  const handleStop = async () => {
    if (streamer) {
      await streamer.stop();
      setStreamer(null);
      setIsRecording(false);
    }
  };

  return (
    <div style={{ padding: "20px", fontFamily: "Arial, sans-serif" }}>
      <h1>실시간 음성 스트리밍</h1>
      <div style={{ marginBottom: "20px" }}>
        <p>
          <strong>서버 URL:</strong> {serverUrl}
        </p>
        <p>
          <strong>설정:</strong> 16kHz, 1 Channel, 16 bits per sample (PCM)
        </p>
      </div>

      <div style={{ marginBottom: "20px" }}>
        {!isRecording ? (
          <button
            onClick={handleStart}
            style={{
              padding: "10px 20px",
              fontSize: "16px",
              backgroundColor: "#4CAF50",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            녹음 시작
          </button>
        ) : (
          <button
            onClick={handleStop}
            style={{
              padding: "10px 20px",
              fontSize: "16px",
              backgroundColor: "#f44336",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            녹음 중지
          </button>
        )}
      </div>

      {error && (
        <div
          style={{
            padding: "10px",
            backgroundColor: "#ffebee",
            color: "#c62828",
            borderRadius: "4px",
            marginTop: "10px",
          }}
        >
          <strong>에러:</strong> {error}
        </div>
      )}

      {isRecording && (
        <div
          style={{
            padding: "10px",
            backgroundColor: "#e8f5e9",
            color: "#2e7d32",
            borderRadius: "4px",
            marginTop: "10px",
          }}
        >
          <strong>상태:</strong> 녹음 중... Socket.IO로 PCM 데이터 전송 중
        </div>
      )}
    </div>
  );
}
