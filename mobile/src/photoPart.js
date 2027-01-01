/** What FormData needs to upload a picked photo from the phone. */
export const photoPart = async (asset, i) => {
  const type = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
  return [{ uri: asset.uri, type, name: `photo-${i + 1}.${type.split('/')[1].replace('jpeg', 'jpg')}` }];
};
