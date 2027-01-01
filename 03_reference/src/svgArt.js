// Original generated cover art and avatars: inline SVG shapes and gradients
// only. No external images, fonts, or third-party artwork anywhere.
import { escapeHtml, hashString, initials, seededRandom } from "./utils.js";

function gradientId(prefix, seedText) {
  return `${prefix}-${hashString(seedText).toString(36)}`;
}

function orbitMotif(rand, palette) {
  const parts = [];
  for (let ring = 0; ring < 4; ring += 1) {
    const radius = 26 + ring * 24;
    parts.push(
      `<ellipse cx="200" cy="90" rx="${radius + 38}" ry="${radius}" fill="none" stroke="${palette[ring % 2]}" stroke-opacity="${0.85 - ring * 0.16}" stroke-width="3"/>`,
    );
  }
  for (let i = 0; i < 7; i += 1) {
    const x = Math.round(30 + rand() * 340);
    const y = Math.round(16 + rand() * 148);
    const r = 3 + Math.round(rand() * 6);
    parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${palette[i % 2]}"/>`);
  }
  parts.push(`<circle cx="200" cy="90" r="20" fill="${palette[0]}"/>`);
  parts.push(`<circle cx="200" cy="90" r="11" fill="#0f1420" fill-opacity="0.35"/>`);
  return parts.join('');
}

function waveMotif(rand, palette) {
  const parts = [];
  for (let row = 0; row < 5; row += 1) {
    const baseY = 34 + row * 30;
    const amp = 8 + rand() * 12;
    let path = `M0 ${baseY}`;
    for (let x = 0; x <= 400; x += 40) {
      const y = Math.round(baseY + Math.sin((x / 400) * Math.PI * 2 + row) * amp);
      path += ` L${x} ${y}`;
    }
    parts.push(
      `<path d="${path}" fill="none" stroke="${palette[row % 2]}" stroke-opacity="${0.95 - row * 0.14}" stroke-width="5" stroke-linecap="round"/>`,
    );
  }
  parts.push(`<circle cx="330" cy="42" r="17" fill="${palette[0]}"/>`);
  return parts.join('');
}

function blocksMotif(rand, palette) {
  const parts = [];
  for (let col = 0; col < 10; col += 1) {
    const height = 30 + Math.round(rand() * 110);
    const x = col * 40 + 4;
    const y = 180 - height;
    parts.push(
      `<rect x="${x}" y="${y}" width="32" height="${height}" rx="5" fill="${palette[col % 2]}" fill-opacity="${0.55 + rand() * 0.4}"/>`,
    );
    parts.push(`<rect x="${x + 6}" y="${y + 8}" width="8" height="8" fill="#0f1420" fill-opacity="0.45"/>`);
  }
  parts.push(`<rect x="0" y="172" width="400" height="8" fill="${palette[0]}"/>`);
  return parts.join('');
}

function peaksMotif(rand, palette) {
  const parts = [];
  for (let layer = 0; layer < 3; layer += 1) {
    let path = `M0 180`;
    for (let x = 0; x <= 400; x += 50) {
      const y = Math.round(52 + layer * 34 + rand() * 44);
      path += ` L${x} ${y}`;
    }
    path += ' L400 180 Z';
    parts.push(
      `<path d="${path}" fill="${palette[layer % 2]}" fill-opacity="${0.4 + layer * 0.24}"/>`,
    );
  }
  parts.push(`<circle cx="72" cy="44" r="19" fill="${palette[1]}"/>`);
  parts.push(`<circle cx="72" cy="44" r="26" fill="none" stroke="${palette[1]}" stroke-opacity="0.5" stroke-width="3"/>`);
  return parts.join('');
}

function ringsMotif(rand, palette) {
  const parts = [];
  for (let i = 0; i < 6; i += 1) {
    const cx = Math.round(50 + rand() * 300);
    const cy = Math.round(30 + rand() * 120);
    const r = 14 + Math.round(rand() * 34);
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${palette[i % 2]}" stroke-opacity="${0.5 + rand() * 0.45}" stroke-width="4"/>`,
    );
  }
  parts.push(`<circle cx="200" cy="90" r="13" fill="${palette[0]}"/>`);
  return parts.join('');
}

function gridMotif(rand, palette) {
  const parts = [];
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      const lit = rand() > 0.55;
      const x = col * 40 + 7;
      const y = row * 36 + 8;
      parts.push(
        `<rect x="${x}" y="${y}" width="26" height="24" rx="5" fill="${lit ? palette[(row + col) % 2] : '#202b44'}" fill-opacity="${lit ? 0.95 : 0.8}"/>`,
      );
    }
  }
  return parts.join('');
}

const MOTIFS = {
  orbit: orbitMotif,
  wave: waveMotif,
  blocks: blocksMotif,
  peaks: peaksMotif,
  rings: ringsMotif,
  grid: gridMotif,
};

export function coverArtSvg(cover, title) {
  const palette = cover?.palette?.length >= 2 ? cover.palette : ['#ffb454', '#5eead4'];
  const motifName = MOTIFS[cover?.motif] ? cover.motif : 'orbit';
  const rand = seededRandom((cover?.seed || 1) * 7919 + hashString(title || motifName));
  const gid = gradientId('cover', `${title || ''}-${cover?.seed || 0}`);
  const shapes = MOTIFS[motifName](rand, palette);
  return [
    `<svg class="cover-art" viewBox="0 0 400 180" role="img" aria-label="Generated cover art for ${escapeHtml(title || 'thread')}">`,
    `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">`,
    `<stop offset="0" stop-color="#182032"/><stop offset="1" stop-color="#0f1420"/>`,
    `</linearGradient></defs>`,
    `<rect width="400" height="180" fill="url(#${gid})"/>`,
    shapes,
    `</svg>`,
  ].join('');
}

export function avatarSvg(user, size = 40) {
  const accent = user?.accent || '#ffb454';
  const label = initials(user?.displayName || '?');
  return [
    `<svg class="avatar" width="${size}" height="${size}" viewBox="0 0 40 40" role="img" aria-label="${escapeHtml(user?.displayName || 'member')}">`,
    `<circle cx="20" cy="20" r="19" fill="${accent}"/>`,
    `<circle cx="20" cy="20" r="19" fill="#0f1420" fill-opacity="0.18"/>`,
    `<text x="20" y="25" text-anchor="middle" font-size="13" font-weight="700" fill="#0f1420">${escapeHtml(label)}</text>`,
    `</svg>`,
  ].join('');
}

export function boardIconSvg(board) {
  const accent = board?.accent || '#ffb454';
  return [
    `<svg class="board-icon" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">`,
    `<rect x="1" y="1" width="20" height="20" rx="6" fill="${accent}" fill-opacity="0.22"/>`,
    `<text x="11" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="${accent}">${escapeHtml(board?.icon || '◆')}</text>`,
    `</svg>`,
  ].join('');
}
