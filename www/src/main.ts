import '../ed.css';
import './fonts.css';
import { isWarThunderFile } from './utils';
import { parseBindings, parseForm } from './parser/bindings';
import { parseBlkBindings } from './parser/blk';
import { renderRefCard } from './renderer';
import {
  edGroupStyles,
  edCategoryStyles,
  wtGroupStyles,
  wtCategoryStyles,
  setGroupStyles,
  setCategoryStyles,
} from './styles';

const form = document.querySelector<HTMLFormElement>('#upload-form');
const fileInput = document.querySelector<HTMLInputElement>('#fileupload');
const output = document.querySelector<HTMLDivElement>('#output');

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!fileInput?.files?.length) {
    alert('Please choose a bindings file.');
    return;
  }

  const file = fileInput.files[0];
  const text = await file.text();
  const formData = new FormData(form);
  const { displayGroups, styling } = parseForm(formData);

  const errors = {
    errors: '',
    misconfigurationWarnings: '',
    unhandledDevicesWarnings: '',
    deviceWarnings: '',
  };

  let result;
  if (isWarThunderFile(text)) {
    setGroupStyles(wtGroupStyles);
    setCategoryStyles(wtCategoryStyles);
    result = parseBlkBindings('run', text, displayGroups, errors);
  } else {
    setGroupStyles(edGroupStyles);
    setCategoryStyles(edCategoryStyles);
    result = parseBindings('run', text, displayGroups, errors);
  }

  if (!output) return;
  output.innerHTML = '';

  if (errors.errors) {
    const err = document.createElement('div');
    err.innerHTML = errors.errors;
    err.style.color = 'red';
    output.appendChild(err);
  }
  if (errors.misconfigurationWarnings) {
    output.insertAdjacentHTML('beforeend', errors.misconfigurationWarnings);
  }
  if (errors.unhandledDevicesWarnings) {
    output.insertAdjacentHTML('beforeend', errors.unhandledDevicesWarnings);
  }
  if (errors.deviceWarnings) {
    output.insertAdjacentHTML('beforeend', errors.deviceWarnings);
  }

  renderRefCard(output, result.physicalKeys, result.modifiers, result.devices, displayGroups, styling);
});
