import { useState, useEffect } from 'react';

interface UseAnimatedTextProps {
    messages: string[];
    interval?: number;
    isActive?: boolean;
}

export function useAnimatedText({
    messages,
    interval = 2000,
    isActive = true
}: UseAnimatedTextProps) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isVisible, setIsVisible] = useState(true);

    useEffect(() => {
        if (!isActive || messages.length === 0) return;

        const timer = setInterval(() => {
            setIsVisible(false);

            setTimeout(() => {
                setCurrentIndex((prevIndex) => (prevIndex + 1) % messages.length);
                setIsVisible(true);
            }, 150); // Half of the fade transition duration
        }, interval);

        return () => clearInterval(timer);
    }, [messages, interval, isActive]);

    return {
        currentMessage: messages[currentIndex] || '',
        isVisible,
        currentIndex
    };
}
