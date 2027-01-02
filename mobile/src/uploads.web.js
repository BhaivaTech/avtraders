// Browser version, used only to test the screens on a computer.
export function deletePickedFiles() {}

export const pickFile = (types) => new Promise((resolve) => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = types.join(',');
  input.onchange = () => {
    const [f] = input.files;
    resolve(f ? { uri: URL.createObjectURL(f), name: f.name, type: f.type, size: f.size } : null);
  };
  input.oncancel = () => resolve(null);
  input.click();
});

export const deleteFile = (uri) => URL.revokeObjectURL(uri);

export const filePart = async ({ uri, name, type }) => [new Blob([await (await fetch(uri)).blob()], { type }), name];
