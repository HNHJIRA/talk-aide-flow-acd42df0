import { useEffect, useRef, useState } from "react";
import { Monitor, Camera, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { captureScreenVideo } from "@/lib/audio/meeting-source";

/** A separate video-only stream; never connected to transcription or meeting PCM. */
export function ScreenShareControl() {
  const stream = useRef<MediaStream | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const [sharing, setSharing] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const stop = () => { stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; setSharing(false); setImage(null); };
  useEffect(() => () => stream.current?.getTracks().forEach(track => track.stop()), []);
  useEffect(() => { if (video.current) video.current.srcObject = stream.current; }, [sharing]);
  const share = async () => {
    try {
      const next = await captureScreenVideo(navigator.mediaDevices);
      // Defensive removal if a browser returns an audio track despite audio:false.
      next.getAudioTracks().forEach(track => { track.stop(); next.removeTrack(track); });
      stream.current = next;
      const track = next.getVideoTracks()[0];
      if (!track) { stop(); throw new Error("No screen video was returned."); }
      track.onended = stop;
      setSharing(true);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Screen sharing failed."); }
  };
  const capture = () => {
    const element = video.current;
    if (!element?.videoWidth || !element.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = element.videoWidth; canvas.height = element.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(element, 0, 0); setImage(canvas.toDataURL("image/png"));
  };
  return <div className="flex items-center gap-2">
    {!sharing ? <Button size="sm" variant="outline" onClick={() => void share()}><Monitor className="size-4" /> Share Screen</Button> : <>
      <Popover><PopoverTrigger asChild><Button size="sm" variant="outline"><Monitor className="size-4" /> Screen</Button></PopoverTrigger>
        <PopoverContent side="top" className="w-80"><video ref={element => { video.current = element; if (element) element.srcObject = stream.current; }} autoPlay muted playsInline className="aspect-video w-full rounded-md bg-muted" />
          <Button size="sm" variant="outline" className="mt-2" onClick={capture}><Camera className="size-4" /> Screenshot</Button>
          {image ? <a href={image} download="interviewcopilot-screen.png" className="mt-3 block text-sm text-primary underline"><img src={image} alt="Screen snapshot" className="mb-2 aspect-video w-full object-contain" />Download screenshot</a> : null}
        </PopoverContent></Popover>
      <Button size="icon" variant="ghost" title="Stop screen sharing" aria-label="Stop screen sharing" onClick={stop}><Square className="size-4" /></Button>
    </>}
  </div>;
}