// Photos from the camera or the gallery.
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

/** Returns the chosen photos, or an empty list. */
export async function choosePhotos(fromCamera, { quality = 0.5, limit = 1 } = {}) {
  try {
    if (fromCamera) {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) {
        Alert.alert('Camera is not allowed', 'Allow the camera for this app in your phone settings, or choose a photo from your gallery.');
        return [];
      }
    }
    const options = { mediaTypes: ['images'], quality, exif: false };
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: limit > 1, selectionLimit: limit });
    return result.canceled ? [] : result.assets;
  } catch {
    Alert.alert('Could not add the photo', 'Please try again.');
    return [];
  }
}

/** A chosen photo as a file to upload: { uri, name, type, size }. */
export function photoFile(asset, name) {
  const type = ['image/png', 'image/webp'].includes(asset.mimeType) ? asset.mimeType : 'image/jpeg';
  return { uri: asset.uri, type, name: `${name}.${type.split('/')[1].replace('jpeg', 'jpg')}`, size: asset.fileSize || 0 };
}
