import { Button } from "../ui/button";
import { TabletSmartphone, Monitor, Smartphone } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { DeviceType } from "@/lib/interfaces";

interface DeviceSelectorProps {
    deviceType: DeviceType;
    onDeviceChange: (deviceType: DeviceType) => void;
}

export function DeviceSelector({ deviceType, onDeviceChange }: DeviceSelectorProps) {
    const getDeviceIcon = () => {
        switch (deviceType) {
            case 'mobile':
                return <Smartphone className="size-4" />;
            case 'tablet':
                return <TabletSmartphone className="size-4" />;
            case 'desktop':
            default:
                return <Monitor className="size-4" />;
        }
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    size="sm"
                    variant="outline"
                    className="cursor-pointer"
                >
                    {getDeviceIcon()}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                    value={deviceType}
                    onValueChange={(value) => onDeviceChange(value as DeviceType)}
                >
                    <DropdownMenuRadioItem value="mobile">
                        <Smartphone className="size-4 mr-2" />
                        Celular
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="tablet">
                        <TabletSmartphone className="size-4 mr-2" />
                        Tablet
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="desktop">
                        <Monitor className="size-4 mr-2" />
                        Desktop
                    </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
