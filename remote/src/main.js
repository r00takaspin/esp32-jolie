const SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const RX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
const TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

const connectButton = document.querySelector('#connect');
const commandButtons = [...document.querySelectorAll('[data-command]')];
const statusText = document.querySelector('#status');
const statusDot = document.querySelector('#statusDot');
const logElement = document.querySelector('#log');
let rxCharacteristic;
let busy = false;

function log(message) {
  const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  logElement.textContent = `[${time}] ${message}\n` + logElement.textContent.split('\n').slice(0, 7).join('\n');
}

function updateUi() {
  const connected = Boolean(rxCharacteristic?.service?.device?.gatt?.connected);
  statusText.textContent = connected ? (busy ? 'Выполняет команду…' : 'PetDog-C3 подключён') : 'Не подключено';
  statusDot.classList.toggle('online', connected);
  statusDot.classList.toggle('busy', connected && busy);
  connectButton.textContent = connected ? 'Отключить' : 'Подключить PetDog-C3';
  commandButtons.forEach(button => {
    button.disabled = !connected || (busy && button.dataset.command !== 'stop');
  });
}

function onNotification(event) {
  const message = new TextDecoder().decode(event.target.value);
  log(message);
  if (message.startsWith('RUN:')) busy = true;
  if (message.startsWith('DONE:') || message.startsWith('ERROR:') || message.startsWith('READY:')) busy = false;
  updateUi();
}

function onDisconnect() {
  rxCharacteristic = undefined;
  busy = false;
  log('Bluetooth отключён');
  updateUi();
}

async function connect() {
  if (rxCharacteristic?.service?.device?.gatt?.connected) {
    rxCharacteristic.service.device.gatt.disconnect();
    return;
  }
  if (!navigator.bluetooth) {
    log('Web Bluetooth недоступен. Открой страницу в Chrome на Mac.');
    return;
  }
  try {
    connectButton.disabled = true;
    statusText.textContent = 'Выбери PetDog-C3…';
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ name: 'PetDog-C3' }],
      optionalServices: [SERVICE],
    });
    device.addEventListener('gattserverdisconnected', onDisconnect);
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(SERVICE);
    rxCharacteristic = await service.getCharacteristic(RX);
    const txCharacteristic = await service.getCharacteristic(TX);
    await txCharacteristic.startNotifications();
    txCharacteristic.addEventListener('characteristicvaluechanged', onNotification);
    busy = false;
    log('Подключено. Можно отправлять команды.');
    updateUi();
  } catch (error) {
    log(error.message);
    updateUi();
  } finally {
    connectButton.disabled = false;
  }
}

async function sendCommand(command) {
  if (!rxCharacteristic || (busy && command !== 'stop')) return;
  try {
    await rxCharacteristic.writeValueWithoutResponse(new TextEncoder().encode(command + '\n'));
    log('Отправлено: ' + command);
  } catch (error) {
    log('Ошибка отправки: ' + error.message);
  }
}

connectButton.addEventListener('click', connect);
commandButtons.forEach(button => button.addEventListener('click', () => sendCommand(button.dataset.command)));
updateUi();
