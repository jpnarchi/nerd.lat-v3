import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';
import { Button } from '../ui/button';
import { Mic, MicOff } from 'lucide-react';
import { useEffect } from 'react';

export function MicrophoneButton({ isDisabled, setInput, onListeningChange }: { isDisabled: boolean, setInput: (input: string) => void, onListeningChange?: (listening: boolean) => void }) {
    const {
        transcript,
        listening,
        resetTranscript,
        browserSupportsSpeechRecognition,
    } = useSpeechRecognition();

    // Update input whenever transcript changes
    useEffect(() => {
        if (transcript) {
            setInput(transcript);
        }
    }, [transcript, setInput]);

    // Notify parent when listening state changes
    useEffect(() => {
        onListeningChange?.(listening);
    }, [listening, onListeningChange]);

    const startListening = () => {
        resetTranscript();
        SpeechRecognition.startListening({
            continuous: true,
            language: 'es-ES'
        });
    };

    const stopListening = () => {
        SpeechRecognition.stopListening();
    };

    const toggle = () => {
        if (!browserSupportsSpeechRecognition) return;

        if (listening) {
            stopListening();
        } else {
            startListening();
        }
    };

    // if (!browserSupportsSpeechRecognition) {
    //     return null;
    // }

    return (
        <Button
            onClick={toggle}
            type="button"
            size="icon"
            variant="ghost"
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
            disabled={isDisabled}
        >
            {listening ? (
                <MicOff className="w-5 h-5 text-red-500" />
            ) : (
                <Mic className="w-5 h-5 text-gray" />
            )}
        </Button>
    );
}