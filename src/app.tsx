import AudioRecorder from "./AudioRecorder";

export default function App() {
  const serverUrl = "ws://localhost:3000";

  return <AudioRecorder serverUrl={serverUrl} />;
}
