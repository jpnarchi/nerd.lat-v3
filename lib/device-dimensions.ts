import { DeviceType } from "./interfaces";

export const getDeviceDimensions = (deviceType: DeviceType) => {
    switch (deviceType ) {
        case 'mobile':
            return { width: '375px', height: '100%' };
        case 'tablet':
            return { width: '768px', height: '100%' };
        case 'desktop':
        default:
            return { width: '100%', height: '100%' };
    }
};