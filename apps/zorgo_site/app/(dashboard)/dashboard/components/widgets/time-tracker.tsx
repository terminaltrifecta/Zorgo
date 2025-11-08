"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Play, Pause, RotateCcw, Flag } from "lucide-react";
import { cn } from "@/lib/utils";

interface TimeTrackerProps {
  config: {
    title?: string;
    projectName?: string;
    autoStart?: boolean;
    showSeconds?: boolean;
    theme?: string;
  };
}

export function TimeTracker({ config }: TimeTrackerProps) {
  const {
    title = "Time Tracker",
    projectName = "Current Task",
    autoStart = false,
    showSeconds = true,
    theme = "purple",
  } = config;

  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(autoStart);
  const [sessions, setSessions] = useState<number[]>([]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;

    if (isRunning) {
      interval = setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } else if (!isRunning && seconds !== 0 && interval) {
      clearInterval(interval);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, seconds]);

  const formatTime = useCallback(
    (totalSeconds: number) => {
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const secs = totalSeconds % 60;

      if (showSeconds) {
        return `${hours.toString().padStart(2, "0")}:${minutes
          .toString()
          .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
      }

      return `${hours.toString().padStart(2, "0")}:${minutes
        .toString()
        .padStart(2, "0")}`;
    },
    [showSeconds]
  );

  const handleStartStop = () => {
    setIsRunning(!isRunning);
  };

  const handleReset = () => {
    setSeconds(0);
    setIsRunning(false);
  };

  const handleFinish = () => {
    if (seconds > 0) {
      setSessions([...sessions, seconds]);
      handleReset();
    }
  };

  const totalSessionTime = sessions.reduce((acc, time) => acc + time, 0);

  const getThemeColors = () => {
    switch (theme) {
      case "purple":
        return {
          primary: "text-purple-600",
          bg: "bg-purple-100",
          button: "bg-purple-600 hover:bg-purple-700",
        };
      case "blue":
        return {
          primary: "text-blue-600",
          bg: "bg-blue-100",
          button: "bg-blue-600 hover:bg-blue-700",
        };
      default:
        return {
          primary: "text-purple-600",
          bg: "bg-purple-100",
          button: "bg-purple-600 hover:bg-purple-700",
        };
    }
  };

  const colors = getThemeColors();

  return (
    <div className="flex flex-col h-full">
      <h3 className="text-lg font-semibold mb-2">{title}</h3>

      <div className="flex-1 flex flex-col justify-center items-center space-y-4">
        <div className="text-center">
          <p className="text-sm text-muted-foreground mb-1">{projectName}</p>
          <div className={cn("text-5xl font-mono font-bold", colors.primary)}>
            {formatTime(seconds)}
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={handleStartStop}
            size="lg"
            className={cn("gap-2", colors.button, "text-white")}
          >
            {isRunning ? (
              <>
                <Pause className="h-4 w-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Start
              </>
            )}
          </Button>

          <Button
            onClick={handleReset}
            size="lg"
            variant="outline"
            disabled={seconds === 0}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>

          <Button
            onClick={handleFinish}
            size="lg"
            variant="outline"
            disabled={seconds === 0}
          >
            <Flag className="h-4 w-4" />
          </Button>
        </div>

        {sessions.length > 0 && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg w-full">
            <p className="text-xs text-muted-foreground mb-1">
              Sessions today: {sessions.length}
            </p>
            <p className="text-sm font-medium">
              Total time: {formatTime(totalSessionTime)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
