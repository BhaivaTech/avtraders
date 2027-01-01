// Browser version, used only to test the screens on a computer.
export const photoPart = async (asset, i) => [await (await fetch(asset.uri)).blob(), `photo-${i + 1}.jpg`];
