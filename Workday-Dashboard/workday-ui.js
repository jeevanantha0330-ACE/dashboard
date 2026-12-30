(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  let pendingPhoto = '', photoBusy = false;
  const read = (key, fallback) => {
    try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, value); } catch { /* Storage may be disabled. */ }
  };
  const theme = read('workday-theme', 'dark');
  const font = read('workday-font', 'normal');
  document.documentElement.dataset.theme = ['dark', 'light'].includes(theme) ? theme : 'dark';
  document.documentElement.dataset.font = ['small', 'normal', 'large', 'xlarge'].includes(font) ? font : 'normal';
  const initials = name => (name || 'Your profile').trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();
  function paintPhoto(element, photo, name) {
    if (!element) return;
    element.replaceChildren();
    if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo || '')) {
      const image = document.createElement('img');
      image.src = photo;
      image.alt = '';
      element.append(image);
    } else element.textContent = initials(name);
  }
  function render(profile) {
    paintPhoto($('#avatar'), profile.photoData, profile.name);
    paintPhoto($('#menuAvatar'), profile.photoData, profile.name);
    const label = $('#topName');
    if (label) label.textContent = profile.name || 'My profile';
    const email = $('#profileEmail');
    if (email) email.textContent = profile.email || 'No email added';
  }
  function preparePhoto(profile) {
    pendingPhoto = profile.photoData || '';
    paintPhoto($('#photoPreview'), pendingPhoto, profile.name);
  }
  function menu(open, kind = 'profile') {
    const target = kind === 'profile' ? 'profile' : 'settings';
    $(`#${target}Menu`).hidden = !open;
    $(`#${target}Toggle`).setAttribute('aria-expanded', String(open));
    if (open) menu(false, target === 'profile' ? 'settings' : 'profile');
  }
  $('#themeSelect').value = document.documentElement.dataset.theme;
  $('#fontSelect').value = document.documentElement.dataset.font;
  $('#themeSelect').addEventListener('change', event => {
    document.documentElement.dataset.theme = event.target.value;
    write('workday-theme', event.target.value);
  });
  $('#fontSelect').addEventListener('change', event => {
    document.documentElement.dataset.font = event.target.value;
    write('workday-font', event.target.value);
  });
  $('#profileToggle').addEventListener('click', () => menu($('#profileMenu').hidden));
  $('#settingsToggle').addEventListener('click', () => menu($('#settingsMenu').hidden, 'settings'));
  document.addEventListener('click', event => {
    if (!event.target.closest('.profile-wrap') || event.target.closest('[data-ws-action="profile"]')) { menu(false); menu(false, 'settings'); }
    if (event.target.closest('#removePhoto')) {
      pendingPhoto = '';
      const input = $('#profilePhotoInput');
      if (input) input.value = '';
      paintPhoto($('#photoPreview'), '', $('#profileForm [name="name"]')?.value);
      $('#photoStatus').textContent = 'Photo removed. Save profile to apply.';
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!$('#profileMenu').hidden) { menu(false); $('#profileToggle').focus(); }
      else if (!$('#settingsMenu').hidden) { menu(false, 'settings'); $('#settingsToggle').focus(); }
    }
  });
  document.addEventListener('change', event => {
    if (event.target.id !== 'profilePhotoInput') return;
    const file = event.target.files[0];
    const status = $('#photoStatus');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      status.textContent = 'Choose a JPEG, PNG, or WebP image under 5 MB.';
      event.target.value = '';
      return;
    }
    photoBusy = true;
    status.textContent = 'Preparing photo…';
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const size = Math.min(image.naturalWidth, image.naturalHeight);
        canvas.getContext('2d').drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2, size, size, 0, 0, 256, 256);
        pendingPhoto = canvas.toDataURL('image/jpeg', 0.85);
        paintPhoto($('#photoPreview'), pendingPhoto, '');
        status.textContent = 'Photo ready. Save profile to apply.';
      } catch { status.textContent = 'Could not prepare that image. Try another photo.'; }
      finally { photoBusy = false; URL.revokeObjectURL(url); }
    };
    image.onerror = () => {
      photoBusy = false;
      URL.revokeObjectURL(url);
      status.textContent = 'Could not read that image. Try another photo.';
    };
    image.src = url;
  });
  document.addEventListener('submit', event => {
    if (event.target.id === 'profileForm' && photoBusy) {
      event.preventDefault();
      event.stopImmediatePropagation();
      $('#photoStatus').textContent = 'Please wait for the photo to finish loading.';
    }
  }, true);
  window.WorkdayUI = { render, preparePhoto, getPhoto: () => pendingPhoto, closeMenus: () => { menu(false); menu(false, 'settings'); } };
})();
