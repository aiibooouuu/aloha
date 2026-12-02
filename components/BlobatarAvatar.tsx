
import React from 'react';
import { Blobatar } from '@blobatar/react-native';

type BlobatarAvatarProps = {
name: string;
size?: number;
background?: boolean;
};

export default function BlobatarAvatar({
name,
size = 44,
background = false,
}: BlobatarAvatarProps) {
const seed = name.trim() || 'Aloha';

return (
    <Blobatar
    name={seed}
    size={size}
    background={background}
    />
);
}
