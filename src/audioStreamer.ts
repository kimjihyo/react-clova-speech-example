import { makeWorkletURL, resampleLinear } from "./utils";
import { io, Socket } from "socket.io-client";

export interface AudioStreamerConfig {
  serverUrl: string;
  sampleRate: number; // 16000
  channels: number; // 1
  bitsPerSample: number; // 16
  namespace?: string; // Socket.IO namespace (선택)
}

export class AudioStreamer {
  private config: AudioStreamerConfig;
  private audioContext: AudioContext | null = null;
  private audioWorkletNode: AudioWorkletNode | null = null;
  private mediaStream: MediaStream | null = null;
  private socket: Socket | null = null;
  private isRecording = false;

  constructor(config: AudioStreamerConfig) {
    this.config = config;
  }

  async start(): Promise<void> {
    if (this.isRecording) {
      console.warn("Already recording");
      return;
    }

    try {
      // 1. Socket.IO 연결
      await this.connectSocket();

      // 2. 마이크 권한 요청 및 MediaStream 획득
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 48000, // 브라우저 기본값 (48kHz or 44.1kHz)
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // 3. AudioContext 생성
      this.audioContext = new AudioContext();
      const source = this.audioContext.createMediaStreamSource(
        this.mediaStream
      );

      // 4. AudioWorklet 로드
      const workletURL = makeWorkletURL();
      await this.audioContext.audioWorklet.addModule(workletURL);

      // 5. AudioWorkletNode 생성
      this.audioWorkletNode = new AudioWorkletNode(
        this.audioContext,
        "mic-tap"
      );

      // 6. AudioWorklet에서 데이터 수신 및 처리
      this.audioWorkletNode.port.onmessage = (event) => {
        const audioData: Float32Array = event.data;
        this.processAudioData(audioData);
      };

      // 7. 오디오 그래프 연결
      source.connect(this.audioWorkletNode);
      this.audioWorkletNode.connect(this.audioContext.destination);

      // 8. 서버에 녹음 시작 알림
      if (this.socket) {
        this.socket.emit("start-recording");
      }

      this.isRecording = true;
      console.log("Recording started");
    } catch (error) {
      console.error("Failed to start recording:", error);
      await this.stop();
      throw error;
    }
  }

  private async connectSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      const namespace = this.config.namespace || "";
      this.socket = io(this.config.serverUrl + namespace, {
        transports: ["websocket"],
      });

      this.socket.on("connect", () => {
        console.log("Connected");
        resolve();
      });

      this.socket.on("connect_error", (error: Error) => {
        console.error("Socket.IO connection error:", error);
        reject(error);
      });

      this.socket.on("disconnect", () => {
        console.log("Socket.IO disconnected");
      });

      // 서버로부터 이벤트 수신
      this.socket.on("recording-started", () => {
        console.log("Recording ready");
      });

      this.socket.on("audio-received", (data: { size: number }) => {
        console.log(`Received: ${data.size} bytes`);
      });

      this.socket.on("recording-stopped", () => {
        console.log("Recording ended");
      });
    });
  }

  private processAudioData(audioData: Float32Array): void {
    if (!this.socket || !this.socket.connected) {
      return;
    }

    // 브라우저 샘플레이트(48kHz or 44.1kHz) -> 16kHz 리샘플링
    const currentSampleRate = this.audioContext?.sampleRate || 48000;
    const resampled = resampleLinear(
      audioData,
      currentSampleRate,
      this.config.sampleRate
    );

    // Float32Array (-1.0 ~ 1.0) -> Int16Array (-32768 ~ 32767) 변환
    const pcmData = this.floatToPCM16(resampled);

    // PCM 데이터를 Socket.IO로 전송 (바이너리 데이터)
    this.socket.emit("audio-data", pcmData.buffer);
  }

  private floatToPCM16(float32Array: Float32Array): Int16Array {
    const pcm16 = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      // Float32 (-1.0 ~ 1.0)를 Int16 (-32768 ~ 32767)로 변환
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return pcm16;
  }

  async stop(): Promise<void> {
    this.isRecording = false;

    // 서버에 녹음 종료 알림
    if (this.socket && this.socket.connected) {
      this.socket.emit("stop-recording");
    }

    // AudioWorkletNode 정리
    if (this.audioWorkletNode) {
      this.audioWorkletNode.disconnect();
      this.audioWorkletNode = null;
    }

    // AudioContext 정리
    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
    }

    // MediaStream 정리
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    // Socket.IO 정리
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    console.log("Recording stopped");
  }

  getRecordingState(): boolean {
    return this.isRecording;
  }
}
