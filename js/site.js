(function () {
    'use strict';

    var menuLinks = Array.prototype.slice.call(document.querySelectorAll('.menu a'));
    var screens = Array.prototype.slice.call(document.querySelectorAll('.screen'));
    var soundButton = document.getElementById('sound');
    var soundOn = true;
    var audio;

    document.getElementById('year').textContent = new Date().getFullYear();

    // ---------- Menu blips (on until the visitor turns them off) ----------
    function blip(freq) {
        if (!soundOn || !wakeAudio()) return;
        var osc = audio.createOscillator();
        var gain = audio.createGain();
        osc.type = 'square';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.04, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.09);
        osc.connect(gain);
        gain.connect(audio.destination);
        osc.start();
        osc.stop(audio.currentTime + 0.09);
    }

    // Browsers only allow audio to start from a click or key press
    function wakeAudio() {
        var Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return false;
        audio = audio || new Context();
        audio.resume();
        return true;
    }

    // A switch click: two very short bursts of fading noise, one down and one back
    function switchClick() {
        if (!soundOn || !wakeAudio()) return;
        [0, 0.07].forEach(function (delay, n) {
            var buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.018), audio.sampleRate);
            var data = buffer.getChannelData(0);
            for (var i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 4);
            var source = audio.createBufferSource();
            var gain = audio.createGain();
            source.buffer = buffer;
            gain.gain.value = n ? 0.2 : 0.4;
            source.connect(gain);
            gain.connect(audio.destination);
            source.start(audio.currentTime + delay);
        });
    }

    soundButton.addEventListener('click', function () {
        soundOn = !soundOn;
        soundButton.setAttribute('aria-pressed', String(soundOn));
        soundButton.textContent = 'Sound: ' + (soundOn ? 'on' : 'off');
        blip(880);
        // Sound also covers the valley music, and a jingle that is still playing
        if (!soundOn) {
            if (!secretSound.paused) musicDue = true;
            secretSound.pause();
            valleyMusic.pause();
        } else if (musicDue) {
            valleyMusic.muted = false;
            playQuietly(valleyMusic);
        }
    });

    // ---------- Screens ----------
    function show(id) {
        var found = screens.some(function (s) { return s.id === id; });
        if (!found) id = screens[0].id;
        screens.forEach(function (s) { s.classList.toggle('active', s.id === id); });
        menuLinks.forEach(function (a) {
            a.setAttribute('aria-current', String(a.hash === '#' + id));
        });
    }

    document.documentElement.classList.add('js');
    show(location.hash.slice(1));
    window.addEventListener('hashchange', function () { show(location.hash.slice(1)); });

    menuLinks.forEach(function (a) {
        a.addEventListener('click', function (e) {
            e.preventDefault();
            history.replaceState(null, '', a.hash);
            show(a.hash.slice(1));
            blip(660);
        });
    });

    // ---------- Project dialog boxes ----------
    Array.prototype.forEach.call(document.querySelectorAll('[data-dialog]'), function (a) {
        a.addEventListener('click', function (e) {
            e.preventDefault();
            document.getElementById(a.getAttribute('data-dialog')).showModal();
            blip(660);
        });
    });

    Array.prototype.forEach.call(document.querySelectorAll('dialog'), function (d) {
        // A click on the backdrop lands on the dialog itself, outside its box.
        d.addEventListener('click', function (e) {
            var r = d.getBoundingClientRect();
            var outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
            if (e.target === d && outside) d.close();
        });
        d.addEventListener('close', function () { blip(330); });
    });

    // ---------- Keyboard: arrows or W/S move, Right/Enter go in, Left/Esc come back ----------
    document.addEventListener('keydown', function (e) {
        if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;

        var key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        var current = document.activeElement;
        var screen = document.querySelector('.screen.active');
        var inScreen = screen.contains(current);
        var list = inScreen ? Array.prototype.slice.call(screen.querySelectorAll('a')) : menuLinks;
        var index = list.indexOf(current);
        var step = (key === 'ArrowDown' || key === 's') ? 1 : (key === 'ArrowUp' || key === 'w') ? -1 : 0;

        if (step) {
            e.preventDefault();
            if (index < 0) {
                index = menuLinks.findIndex(function (a) { return a.getAttribute('aria-current') === 'true'; });
                list = menuLinks;
                step = 0;
            }
            var next = list[(index + step + list.length) % list.length];
            next.focus();
            if (!inScreen) {
                history.replaceState(null, '', next.hash);
                show(next.hash.slice(1));
            }
            blip(520);
        } else if (!inScreen && index >= 0 && (key === 'ArrowRight' || key === 'd' || key === 'Enter')) {
            var first = screen.querySelector('a');
            if (first) {
                e.preventDefault();
                history.replaceState(null, '', current.hash);
                show(current.hash.slice(1));
                document.querySelector('.screen.active a').focus();
                blip(660);
            }
        } else if (inScreen && (key === 'ArrowLeft' || key === 'a' || key === 'Escape')) {
            e.preventDefault();
            document.querySelector('.menu a[aria-current="true"]').focus();
            blip(330);
        }
    });

    // ---------- Konami code: up up down down left right left right B A ----------
    var konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
    var recentKeys = [];
    var secret = document.getElementById('secret');
    var secretSound = new Audio('files/sounds/ringtones-zelda-1.mp3');
    var secretTimer;
    secretSound.preload = 'none';
    // background music for the valley, which starts when the jingle is over
    var valleyMusic = new Audio('files/sounds/hyrule-field-morning.mp3');
    var musicDue = false;
    valleyMusic.preload = 'none';
    valleyMusic.loop = true;
    valleyMusic.volume = 0.35;

    function playQuietly(sound) {
        var playing = sound.play();
        if (playing) playing.catch(function () {}); // blocked or missing sound is not an error worth showing
    }

    secretSound.addEventListener('ended', function () {
        musicDue = true;
        if (soundOn) playQuietly(valleyMusic);
    });

    function unlockSecret() {
        if (document.querySelector('dialog[open]')) return;
        // the valley stays until the page is reloaded; it arrives in daylight
        secretMode = true;
        lampOn = true;
        lampButton.setAttribute('aria-pressed', 'true');
        drawLamp();
        drawStudy();
        secret.showModal();
        clearTimeout(secretTimer);
        secretTimer = setTimeout(function () { secret.close(); }, 5000);
        valleyMusic.pause();
        if (!soundOn) {
            musicDue = true; // it will start if Sound is switched on
            return;
        }
        musicDue = false;
        // Safari only lets a sound start later if it was first touched by a key press
        valleyMusic.muted = true;
        var primed = valleyMusic.play();
        if (primed) primed.then(function () {
            if (!musicDue) valleyMusic.pause();
            valleyMusic.currentTime = 0;
            valleyMusic.muted = false;
        }, function () { valleyMusic.muted = false; });
        secretSound.currentTime = 0;
        playQuietly(secretSound);
    }
    secret.addEventListener('close', function () {
        clearTimeout(secretTimer);
    });

    // Compare the last ten keys, so an extra Up at the start doesn't spoil the code
    document.addEventListener('keydown', function (e) {
        if (e.repeat) return;
        recentKeys = recentKeys.concat(e.code).slice(-konami.length);
        if (recentKeys.join() === konami.join()) {
            recentKeys = [];
            unlockSecret();
        }
    });

    // ---------- Pixel art: everything below is drawn here, so there are no images to load ----------
    var OUTLINE = '#1b1a22';

    function rect(ctx, color, x, y, w, h) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }

    // A filled rectangle with a one-pixel outline
    function box(ctx, color, x, y, w, h) {
        rect(ctx, OUTLINE, x - 1, y - 1, w + 2, h + 2);
        rect(ctx, color, x, y, w, h);
    }

    // ----- Keyboard and mouse, which light up with the visitor's own -----
    var keyboard = document.getElementById('keyboard').getContext('2d');
    var mouse = document.getElementById('mouse').getContext('2d');
    var pressed = {};
    var mouseDown = false;
    var keys = [];

    function row(y, x, specs, h) {
        specs.forEach(function (spec) {
            if (spec[0]) keys.push({ code: spec[0], x: x, y: y, w: spec[1], h: h || 8 });
            x += spec[1] + 2;
        });
    }
    function letters(text, prefix) {
        return text.split('').map(function (c) { return [prefix + c, 9]; });
    }
    function named(names) {
        return names.split(' ').map(function (n) { return [n, 9]; });
    }
    row(5, 6, [['Escape', 9], ['', 7]].concat(named('F1 F2 F3 F4'), [['', 4]], named('F5 F6 F7 F8'), [['', 4]], named('F9 F10 F11 F12')), 6);
    row(16, 6, [['Backquote', 9]].concat(letters('1234567890', 'Digit'), named('Minus Equal'), [['Backspace', 18]]));
    row(26, 6, [['Tab', 14]].concat(letters('QWERTYUIOP', 'Key'), named('BracketLeft BracketRight'), [['Backslash', 13]]));
    row(36, 6, [['CapsLock', 17]].concat(letters('ASDFGHJKL', 'Key'), named('Semicolon Quote'), [['Enter', 21]]));
    row(46, 6, [['ShiftLeft', 22]].concat(letters('ZXCVBNM', 'Key'), named('Comma Period Slash'), [['ShiftRight', 27]]));
    row(56, 6, [['ControlLeft', 14], ['MetaLeft', 11], ['AltLeft', 11], ['Space', 76], ['AltRight', 11], ['ControlRight', 14]]);
    row(46, 176, [['', 9], ['ArrowUp', 9]]);
    row(56, 176, named('ArrowLeft ArrowDown ArrowRight'));
    row(16, 211, named('NumLock NumpadDivide NumpadMultiply'));
    row(26, 211, named('Numpad7 Numpad8 Numpad9'));
    row(36, 211, named('Numpad4 Numpad5 Numpad6'));
    row(46, 211, named('Numpad1 Numpad2 Numpad3'));
    row(56, 211, [['Numpad0', 20], ['NumpadDecimal', 9]]);

    function drawKeyboard() {
        keyboard.clearRect(0, 0, 248, 68);
        box(keyboard, '#d8cfb4', 1, 1, 246, 65);
        rect(keyboard, '#f1ead3', 1, 1, 246, 1);
        rect(keyboard, '#968c70', 1, 64, 246, 2);
        // status lights above the number pad
        [213, 224, 235].forEach(function (x, i) {
            box(keyboard, i ? '#6b6450' : '#48e06a', x, 7, 5, 2);
        });
        keys.forEach(function (k) {
            var down = pressed[k.code];
            var y = k.y + (down ? 1 : 0);
            var fn = k.code.length > 1 && !/^(Key|Digit|Numpad\d|Space)/.test(k.code);
            box(keyboard, down ? '#ffc861' : fn ? '#bcb394' : '#f1ead3', k.x, y, k.w, k.h);
            if (!down) rect(keyboard, '#968c70', k.x, y + k.h - 2, k.w, 2);
            // a mark standing in for the printed legend
            if (k.code !== 'Space') rect(keyboard, '#5a5446', k.x + 2, y + 2, k.code.length > 6 && k.w > 9 ? 5 : 2, 1);
        });
    }

    function drawMug() {
        var m = document.getElementById('mug').getContext('2d');
        [[13, 8], [14, 11], [13, 14], [19, 12], [20, 15], [19, 18]].forEach(function (p) {
            rect(m, 'rgba(255, 255, 255, .65)', p[0], p[1], 2, 3);
        });
        box(m, '#e9e1cc', 22, 32, 7, 14);
        rect(m, '#9a6638', 23, 35, 3, 8);
        box(m, '#f1ead3', 5, 26, 18, 28);
        rect(m, '#ffffff', 7, 28, 3, 24);
        rect(m, '#d8cfb4', 19, 27, 3, 26);
        box(m, '#4a2a1a', 7, 24, 14, 3);
    }

    function drawMouse() {
        mouse.clearRect(0, 0, 36, 68);
        [[25, 0], [24, 3], [22, 6], [19, 9], [17, 12], [17, 16]].forEach(function (p) {
            rect(mouse, OUTLINE, p[0], p[1], 2, 5);
        });
        mouse.save();
        mouse.translate(0, 10);
        rect(mouse, OUTLINE, 9, 11, 18, 1);
        rect(mouse, OUTLINE, 5, 13, 26, 39);
        rect(mouse, OUTLINE, 9, 52, 18, 2);
        rect(mouse, '#d8cfb4', 9, 12, 18, 40);
        rect(mouse, '#d8cfb4', 6, 14, 24, 36);
        rect(mouse, mouseDown ? '#ffc861' : '#f1ead3', 7, 14, 10, 14);
        rect(mouse, '#f1ead3', 19, 14, 10, 14);
        rect(mouse, OUTLINE, 17, 12, 2, 18);
        rect(mouse, OUTLINE, 6, 29, 24, 1);
        rect(mouse, '#968c70', 9, 48, 18, 4);
        rect(mouse, '#f1ead3', 8, 31, 2, 16);
        rect(mouse, '#b5ab8e', 26, 31, 2, 18);
        rect(mouse, '#968c70', 13, 40, 10, 2);
        mouse.restore();
    }

    function setKey(code, down) {
        pressed[code] = down;
        drawKeyboard();
    }
    document.addEventListener('keydown', function (e) { setKey(e.code, true); });
    document.addEventListener('keyup', function (e) { setKey(e.code, false); });
    window.addEventListener('blur', function () { pressed = {}; drawKeyboard(); });
    document.addEventListener('pointerdown', function () { mouseDown = true; drawMouse(); });
    document.addEventListener('pointerup', function () { mouseDown = false; drawMouse(); });
    drawKeyboard();
    drawMouse();
    drawMug();

    // ----- The study behind the desk -----
    var scene = document.getElementById('scene');
    var ctx = scene.getContext('2d');
    var SCALE = 6; // large room pixels keep the furniture in proportion to the computer
    var seed;

    function random(n) {
        seed = (seed * 16807) % 2147483647;
        return Math.floor(seed / 2147483647 * n);
    }

    function disc(color, x, y, r) {
        for (var dy = -r; dy <= r; dy++) {
            var half = Math.floor(Math.sqrt(r * r - dy * dy));
            rect(ctx, color, x - half, y + dy, half * 2 + 1, 1);
        }
    }

    function glow(x, y, r) {
        [1, 0.7, 0.45].forEach(function (size) {
            disc('rgba(255, 190, 90, .09)', x, y, Math.round(r * size));
        });
    }

    function bookcase(x, y, w, h) {
        var spines = ['#a8432f', '#2f6f55', '#3f5d8c', '#c7953f', '#6d3f6b', '#d8cfb4', '#7a4a2a'];
        box(ctx, '#5c3a22', x, y, w, h);
        rect(ctx, '#2f1d13', x + 3, y, w - 6, h - 3);
        for (var shelf = y + 30; shelf <= y + h - 3; shelf += 32) {
            var bx = x + 4;
            while (bx < x + w - 8) {
                var kind = random(12);
                if (kind === 0) {
                    // a gap with a little trailing plant
                    box(ctx, '#b0603c', bx + 1, shelf - 7, 7, 7);
                    rect(ctx, '#4f9a5c', bx, shelf - 13, 9, 6);
                    rect(ctx, '#387a4a', bx + 7, shelf - 9, 2, 12);
                    bx += 12;
                } else if (kind === 1 && bx < x + w - 22) {
                    // a few books lying flat
                    for (var i = 0; i < 3; i++) box(ctx, spines[random(7)], bx + i, shelf - 6 * (i + 1) + 1, 17 - i * 3, 5);
                    bx += 21;
                } else {
                    var wide = 4 + random(4);
                    var tall = 18 + random(9);
                    wide = Math.min(wide, x + w - 4 - bx);
                    box(ctx, spines[random(7)], bx, shelf - tall, wide, tall);
                    rect(ctx, '#f2d98a', bx, shelf - tall + 4, wide, 2);
                    bx += wide + 1;
                }
            }
            rect(ctx, '#8a5a31', x, shelf, w, 3);
            rect(ctx, OUTLINE, x, shelf + 3, w, 1);
        }
    }

    // ----- What is outside the window: set by the visitor's date and clock -----
    // To preview, add for example ?season=fall&time=dusk to the address
    var query = new URLSearchParams(location.search);

    function outdoors() {
        var now = new Date();
        var day = (now.getMonth() + 1) * 100 + now.getDate(); // March 15 is 315
        var season = day >= 1201 || day < 315 ? 'winter' : day < 701 ? 'spring' : day < 921 ? 'summer' : 'fall';
        if (/^(winter|spring|summer|fall)$/.test(query.get('season'))) season = query.get('season');

        var sun = { winter: [7, 17], spring: [6.5, 19.5], summer: [6, 20], fall: [7, 18.5] }[season];
        var hour = now.getHours() + now.getMinutes() / 60;
        var time = hour < sun[0] - 0.5 || hour >= sun[1] + 0.75 ? 'night'
            : hour < sun[0] + 1.25 ? 'dawn'
            : hour < sun[1] - 0.75 ? 'day' : 'dusk';
        if (/^(dawn|day|dusk|night)$/.test(query.get('time'))) time = query.get('time');
        return { season: season, time: time };
    }

    function windowView(x, y, w, h) {
        var view = outdoors();
        var season = view.season, time = view.time;
        var dark = time === 'night';
        // upper sky, lower sky
        var sky = {
            dawn: ['#7d86c4', '#f2b8a0'],
            day: ['#69b4ea', '#aedcf2'],
            dusk: ['#4b4380', '#e8895a'],
            night: ['#1d2b55', '#2b3f70']
        }[time];
        if (season === 'fall' && time === 'day') sky = ['#8b9bb0', '#bcc6d0'];
        box(ctx, sky[0], x, y, w, h);
        rect(ctx, sky[1], x, y + h * 0.55, w, h * 0.45);
        rect(ctx, sky[1], x, y + h * 0.5, w, 1);

        var orbX = Math.round(x + w * 0.72);
        if (dark) {
            disc('#f4efd0', orbX, Math.round(y + h * 0.18), 7);
            if (season !== 'winter') for (var n = 0; n < 24; n++) rect(ctx, '#aab4e0', x + random(w), y + random(Math.round(h * 0.5)), 1, 1);
        } else if (!(season === 'fall' && time === 'day')) {
            var sunY = Math.round(y + h * (time === 'day' ? 0.18 : 0.42));
            disc('rgba(255, 230, 150, .35)', orbX, sunY, season === 'summer' ? 11 : 9);
            disc(time === 'day' ? '#ffe57a' : '#ffc06a', orbX, sunY, 6);
        }

        // ground colour, its lit crest, and the leaves on the trees
        var land = {
            winter: ['#dfe8f4', '#ffffff'],
            spring: ['#6fbf55', '#96d66e'],
            summer: ['#4f9a3f', '#72bd55'],
            fall: ['#a98a43', '#c9a852']
        }[season];
        for (var px = 0; px < w; px++) {
            var hill = Math.round(14 + Math.sin(px / 12) * 6);
            rect(ctx, land[0], x + px, y + h - hill, 1, hill);
            rect(ctx, land[1], x + px, y + h - hill, 1, 2);
        }
        var spot = 0;
        for (var at = 9; at < w - 9; at += 21, spot++) {
            // a tree that would stand behind the upright bar steps to one side of it
            var fromBar = at + 1 - w / 2;
            var t = Math.abs(fromBar) < 8 ? Math.round(w / 2 + (fromBar < 0 ? -10 : 8)) : at;
            if (season === 'winter') {
                for (var i = 0; i < 6; i++) rect(ctx, '#173a35', x + t - i - 1, y + h - 40 + i * 5, i * 2 + 3, 5);
                continue;
            }
            var leaves = {
                spring: spot % 2 ? ['#f2a7c3', '#ffd3e2'] : ['#6fbf55', '#a5e07e'],
                summer: ['#2f7a45', '#4c9a58'],
                fall: [['#c4532f', '#e8793f'], ['#d8932f', '#f2b94a'], ['#9c3b2e', '#c4532f']][spot % 3]
            }[season];
            var top = y + h - 30 - (spot % 2) * 4;
            rect(ctx, '#5c3a22', x + t, top, 3, y + h - 6 - top);
            disc(leaves[0], x + t + 1, top, 8);
            disc(leaves[0], x + t - 4, top + 5, 5);
            disc(leaves[0], x + t + 6, top + 5, 5);
            disc(leaves[1], x + t - 1, top - 3, 3);
        }
        if (dark || time === 'dusk') rect(ctx, dark ? 'rgba(12, 18, 50, .45)' : 'rgba(70, 30, 60, .2)', x, y + h - 42, w, 42);
        if (season === 'winter' && dark) rect(ctx, 'rgba(220, 230, 250, .3)', x, y + h - 9, w, 9);
        rect(ctx, '#9a6638', x + w / 2 - 1, y, 3, h);
        rect(ctx, '#9a6638', x, y + h / 2 - 1, w, 3);
        box(ctx, '#bd8650', x - 6, y + h + 4, w + 12, 4);
        // curtains
        [x - 12, x + w + 2].forEach(function (cx) {
            box(ctx, '#8c3b3b', cx, y - 8, 10, h + 20);
            rect(ctx, '#a84b47', cx + 3, y - 8, 2, h + 20);
            rect(ctx, '#d8a84e', cx, y + h * 0.65, 10, 4);
        });
        rect(ctx, '#d8a84e', x - 16, y - 11, w + 32, 3);
    }

    // ----- The lamp: its own canvas inside a button, so it can be switched -----
    var lampButton = document.getElementById('lamp');
    var lampCtx = lampButton.querySelector('canvas').getContext('2d');
    var lampOn = true;

    function drawLamp(pull) {
        var x = 22, i;
        lampCtx.clearRect(0, 0, 44, 46);
        box(lampCtx, '#c7953f', x - 9, 41, 19, 4);
        rect(lampCtx, '#e8bd66', x - 8, 41, 17, 1);
        box(lampCtx, '#c7953f', x - 1, 18, 3, 22);
        // pull chain
        pull = pull || 0;
        for (i = 19; i < 27 + pull; i += 2) rect(lampCtx, '#e8bd66', x + 8, i, 1, 1);
        rect(lampCtx, '#e8bd66', x + 7, 27 + pull, 3, 2);
        for (i = 0; i < 17; i++) {
            var half = 9 + Math.floor(i / 2);
            rect(lampCtx, OUTLINE, x - half - 1, i + 1, half * 2 + 3, 1);
            rect(lampCtx, lampOn ? '#ffd98a' : '#8d7a55', x - half, i + 1, half * 2 + 1, 1);
        }
        rect(lampCtx, OUTLINE, x - 9, 0, 19, 1);
        rect(lampCtx, lampOn ? '#fff0c2' : '#a8946a', x - 6, 4, 4, 11);
        box(lampCtx, '#c8553f', x - 18, 18, 37, 2);
    }

    // The string dips and springs back, one step at a time
    var pullTimers = [];
    function pullString() {
        pullTimers.forEach(clearTimeout);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        pullTimers = [2, 4, 5, 3, 1, 0].map(function (pull, i) {
            return setTimeout(function () { drawLamp(pull); }, i * 45);
        });
    }

    lampButton.addEventListener('click', function () {
        lampOn = !lampOn;
        lampButton.setAttribute('aria-pressed', String(lampOn));
        drawLamp();
        drawStudy();
        pullString();
        switchClick();
    });

    // ----- Petting the cat: a meow, and its link opens in a new tab -----
    var meows = [1, 2, 3].map(function (n) {
        var sound = new Audio('files/sounds/cat-meows/' + n + '.wav');
        sound.preload = 'none';
        return sound;
    });
    document.getElementById('cat').addEventListener('click', function () {
        if (!soundOn) return;
        var meow = meows[Math.floor(Math.random() * meows.length)];
        meow.currentTime = 0;
        var playing = meow.play();
        if (playing) playing.catch(function () {}); // a blocked or missing sound shouldn't stop the link
    });

    // ----- A tabby asleep, curled on a cushion -----
    function drawCat() {
        var c = document.querySelector('#cat canvas').getContext('2d');
        var W = 64, H = 40;
        var fur = '#e0913f', dark = '#a85f26', light = '#f3b766', cream = '#f7e6c4', pink = '#e58c86';

        function oval(cx, cy, rx, ry) {
            return function (x, y) {
                var dx = (x - cx) / rx, dy = (y - cy) / ry;
                return dx * dx + dy * dy <= 1;
            };
        }
        // Fill a shape pixel by pixel, outlining wherever it ends
        function part(color, inside, edge) {
            for (var y = 0; y < H; y++) {
                for (var x = 0; x < W; x++) {
                    if (!inside(x, y)) continue;
                    var rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
                    rect(c, rim && edge !== false ? (edge || OUTLINE) : color, x, y, 1, 1);
                }
            }
        }
        function dots(color, list) {
            list.forEach(function (p) { rect(c, color, p[0], p[1], p[2] || 1, p[3] || 1); });
        }
        function ear(tip, top, left, right, base) {
            return function (x, y) {
                if (y < top || y > base) return false;
                var t = (y - top) / (base - top);
                return x >= tip + (left - tip) * t - 0.5 && x <= tip + (right - tip) * t + 0.5;
            };
        }

        c.clearRect(0, 0, W, H);

        // cushion
        part('#3f5d8c', oval(32, 33, 31, 6.4));
        part('#5678ab', oval(32, 31.5, 28, 4), false);

        // body, with a lit back and stripes following its curve
        var body = oval(38, 23, 21, 12);
        part(fur, body);
        part(light, oval(37, 16, 13, 3.2), false);
        [[34, 12], [41, 12], [48, 14], [54, 18]].forEach(function (s, n) {
            for (var i = 0; i < 8 - (n === 3 ? 2 : 0); i++) {
                var x = s[0] + Math.floor(i / 3), y = s[1] + i;
                if (body(x + 2, y) && body(x, y - 1)) rect(c, dark, x, y, 2, 1);
            }
        });

        // ears, then the head over their bases
        part(fur, ear(7, 6, 5, 14, 17));
        part(fur, ear(27, 6, 20, 29, 17));
        part(pink, ear(8, 9, 7, 11, 15), false);
        part(pink, ear(26, 9, 23, 27, 15), false);
        part(fur, oval(17, 22, 12.5, 10.5));

        // forehead stripes, muzzle and face
        dots(dark, [[16, 12, 2, 5], [12, 13, 1, 3], [21, 13, 1, 3], [5, 21, 3, 1], [5, 24, 3, 1], [27, 21, 3, 1], [27, 24, 3, 1]]);
        part(cream, oval(17, 27, 6.5, 4), false);
        dots(OUTLINE, [[9, 21], [10, 22, 3, 1], [13, 21], [20, 21], [21, 22, 3, 1], [24, 21]]);
        dots(pink, [[16, 25, 3, 1], [17, 26]]);
        dots(dark, [[17, 27], [15, 28, 2, 1], [18, 28, 2, 1]]);
        dots(cream, [[1, 24, 5, 1], [2, 28, 5, 1], [29, 26, 5, 1], [28, 29, 4, 1]]);

        // the tail wrapped round the front, and a paw tucked under the chin
        // a chain of overlapping circles sweeping from the hip to the chin
        var curve = [[56, 22], [57, 25], [56, 27.5], [54, 29.5], [51, 31], [47, 32], [43, 32.5], [39, 32.5], [35, 32]];
        var tail = function (x, y) {
            return curve.some(function (p, n) { return oval(p[0], p[1], n > 6 ? 2.6 : 3.4, n > 6 ? 2.6 : 3.4)(x, y); });
        };
        part(fur, tail);
        [[55, 27, 4, 1], [52, 30, 2, 2], [46, 31, 2, 3], [41, 31, 2, 3]].forEach(function (d) { dots(dark, [d]); });
        [[35, 31, 2, 3], [34, 32], [37, 31, 1, 3]].forEach(function (d) { dots(dark, [d]); });
        part(cream, oval(23, 31.5, 4.5, 3.2), false);
        part(cream, oval(24, 31.5, 5, 3));
        dots(dark, [[23, 32, 1, 2], [26, 32, 1, 2]]);
    }

    // The desk is measured from the page, so the computer always rests on it
    function deskTop(x, back, front, w) {
        var depth = front - back;
        for (var i = 0; i < depth; i++) {
            var inset = Math.round((depth - i) / depth * 7);
            rect(ctx, '#a8713f', x + inset, back + i, w - inset * 2, 1);
            rect(ctx, OUTLINE, x + inset - 1, back + i, 1, 1);
            rect(ctx, OUTLINE, x + w - inset, back + i, 1, 1);
        }
        rect(ctx, OUTLINE, x + 7, back - 1, w - 14, 1);
        rect(ctx, '#bd8650', x + 7, back, w - 14, 1);
        for (var g = back + 4; g < front - 2; g += 5) {
            for (var gx = x + 12 + random(20); gx < x + w - 30; gx += 40 + random(30)) rect(ctx, '#96602f', gx, g, 14 + random(14), 1);
        }
    }

    function deskFront(x, front, w, floor) {
        // the front runs off the bottom of the page, so the desk never looks like it floats
        box(ctx, '#7c4f2c', x + 2, front + 5, w - 4, floor - front);
        if (floor - front >= 7) box(ctx, '#d8a84e', x + w * 0.15, front + 6, 10, 3);
        if (floor - front >= 7) box(ctx, '#d8a84e', x + w * 0.85 - 10, front + 6, 10, 3);
        // the thick front edge of the top
        box(ctx, '#bd8650', x, front, w, 5);
        rect(ctx, '#8a5a31', x, front + 3, w, 2);
    }

    var cat = document.getElementById('cat');

    function place(el, x, y) {
        el.hidden = false;
        el.style.left = x + 'px';
        el.style.top = y + 'px';
    }

    // ----- Secret mode: the study walls give way to a fantasy valley -----
    var secretMode = false;

    // Fills everything below a rolling line, with a lit edge along the top
    function ridge(color, crest, w, h, height) {
        for (var x = 0; x < w; x++) {
            var y = Math.round(height(x));
            rect(ctx, color, x, y, 1, h - y);
            rect(ctx, crest, x, y, 1, 2);
        }
    }

    function pine(x, y, size, leaf, trunk) {
        rect(ctx, trunk, x, y - 2, 2, 3);
        for (var i = 0; i < size; i++) {
            var half = Math.floor(i / 2) % 3 + Math.floor(i / 4) + 1;
            rect(ctx, leaf, x + 1 - half, y - size - 2 + i, half * 2, 1);
        }
    }

    // Pointed peaks with a shaded face and snow on top
    function mountains(w, h, horizon, day) {
        var rock = day ? '#7f97c2' : '#232b55';
        var shade = day ? '#67809f' : '#1b2145';
        var snow = day ? '#f4f8ff' : '#8d9ac8';
        var snowShade = day ? '#cdd9ee' : '#66739f';
        var heights = [30, 22, 34, 26, 37, 24];
        var peaks = [];
        for (var p = 0; p * 26 < w + 26; p++) {
            peaks.push({ x: p * 26 + 4 + (p % 3) * 3, y: horizon - heights[p % heights.length] });
        }
        for (var x = 0; x < w; x++) {
            var top = horizon + 4;
            var peak = null;
            peaks.forEach(function (pk) {
                // the little steps keep the slopes from looking ruled
                var y = pk.y + Math.abs(x - pk.x) * 1.15 + (Math.abs(x - pk.x) > 1 ? (x * 7 % 5 === 0 ? 1 : 0) : 0);
                if (y < top) { top = y; peak = pk; }
            });
            top = Math.round(top);
            var lee = peak && x > peak.x;
            rect(ctx, lee ? shade : rock, x, top, 1, h - top);
            if (peak) {
                var snowLine = peak.y + 8 + (x % 4 < 2 ? 2 : 0);
                if (top < snowLine) rect(ctx, lee ? snowShade : snow, x, top, 1, snowLine - top);
            }
        }
    }

    function castle(x, y, day) {
        var stone = day ? '#b9bfd1' : '#3d4468';
        var shade = day ? '#8f97b0' : '#2b3152';
        var roof = day ? '#b0485a' : '#4d2b4f';
        var pane = day ? '#4a5070' : '#ffd36b';

        function tower(tx, width, height) {
            box(ctx, stone, tx, y - height, width, height);
            rect(ctx, shade, tx + width - 1, y - height, 1, height);
            // pointed roof with a flag
            for (var i = 0; i * 2 < width; i++) rect(ctx, roof, tx + Math.floor(width / 2) - i, y - height - Math.ceil(width / 2) - 1 + i, i * 2 + 1, 1);
            rect(ctx, OUTLINE, tx + Math.floor(width / 2), y - height - width + 0, 1, 3);
            rect(ctx, '#f2d45c', tx + Math.floor(width / 2) + 1, y - height - width, 3, 2);
            rect(ctx, pane, tx + Math.floor(width / 2), y - height + 3, 1, 2);
        }

        // curtain wall with battlements
        box(ctx, stone, x - 7, y - 5, 15, 5);
        for (var m = x - 7; m < x + 8; m += 3) rect(ctx, stone, m, y - 7, 1, 2);
        tower(x - 9, 5, 9);
        tower(x + 5, 5, 9);
        tower(x - 3, 7, 13);
        rect(ctx, OUTLINE, x - 1, y - 4, 3, 4);
        rect(ctx, pane, x, y - 3, 1, 3);
    }

    function drawValley(w, h, back, side, day) {
        var horizon = Math.round(back * 0.58);
        var i, x;

        // sky, in bands from the top down
        var sky = day ? ['#5aa7e8', '#74b9ee', '#93ccf2', '#b8e0f4', '#dcf0ee']
                      : ['#0d1233', '#141a42', '#1d2552', '#283262', '#354272'];
        sky.forEach(function (color, n) {
            rect(ctx, color, 0, Math.round(horizon * n / 5), w, h);
        });

        var orbX = w - Math.round(Math.max(side, 30) / 2);
        if (day) {
            disc('rgba(255, 236, 150, .35)', orbX, 18, 12);
            disc('#ffe57a', orbX, 18, 8);
        } else {
            for (i = 0; i < w * horizon / 90; i++) rect(ctx, random(4) ? '#aab4e0' : '#ffffff', random(w), random(horizon), 1, 1);
            disc('rgba(220, 230, 255, .15)', orbX, 18, 13);
            disc('#f4efd0', orbX, 18, 8);
            disc('#d9d3b2', orbX - 3, 16, 2);
            disc('#d9d3b2', orbX + 2, 21, 1);
        }

        // far mountains, then the hill the castle stands on
        mountains(w, h, horizon, day);
        var castleX = Math.round(Math.max(side, 40) / 2) + 1;
        var hill = function (px) {
            // a flat top wide enough for the whole castle, then gentle slopes
            var d = Math.max(0, Math.abs(px - castleX) - 15) / 30;
            return horizon + 6 - 18 * Math.exp(-d * d) - Math.sin(px / 19) * 3;
        };
        ridge(day ? '#5f9c6b' : '#1c3b45', day ? '#7ab57f' : '#27505a', w, h, hill);
        castle(castleX, Math.round(hill(castleX)) + 1, day);

        // the valley floor
        ridge(day ? '#6fbf55' : '#1f4a3c', day ? '#96d66e' : '#2c6150', w, h, function (px) {
            return horizon + 14 + Math.sin(px / 31 + 2) * 5;
        });

        // a river winding down from the hills on the right
        var riverX = w - Math.round(Math.max(side, 30) * 0.6);
        for (var y = horizon + 18; y < h; y++) {
            var depth = y - horizon - 18;
            var mid = riverX + Math.round(Math.sin(depth / 9) * (4 + depth / 6));
            var wide = 3 + Math.round(depth / 4);
            rect(ctx, day ? '#5bb8e8' : '#2a4a7a', mid - wide / 2, y, wide, 1);
            if (random(4) === 0) rect(ctx, day ? '#d6f2ff' : '#8fb0e8', mid - wide / 4, y, 3, 1);
        }

        // woods, tufts and flowers
        var leaf = day ? '#2f7a45' : '#122c2e';
        var trunk = day ? '#6e4526' : '#241a1c';
        [[0.08, 30, 17], [0.2, 36, 13], [0.82, 33, 15], [0.93, 24, 19], [0.04, 56, 22], [0.96, 60, 24]].forEach(function (t) {
            var tx = t[0] < 0.5 ? Math.round(t[0] * 2 * Math.max(side, 30)) : Math.round(w - (1 - t[0]) * 2 * Math.max(side, 30));
            pine(tx, horizon + t[1], t[2], leaf, trunk);
        });
        for (i = 0; i < w * (h - horizon) / 70; i++) {
            x = random(w);
            var gy = horizon + 24 + random(Math.max(1, h - horizon - 24));
            if (random(5)) rect(ctx, day ? '#57a843' : '#173a30', x, gy, 1, 2);
            else rect(ctx, day ? ['#ffffff', '#ffd24a', '#f27ba5'][random(3)] : '#7d8ac0', x, gy, 1, 1);
        }
    }

    // ----- Life outside: snow past the study window; clouds, birds and fireflies in the valley -----
    var life = document.getElementById('life');
    var lifeCtx = life.getContext('2d');
    var lifeBack = 0; // where the desk begins, so nothing flies across it
    var lifeTimer;
    var pane = null; // the window glass, when there is room to show it
    var tick = 0;

    // Moves steadily to the right and comes round again from the left
    function wrap(start, speed, span) {
        return Math.round((start + tick * speed) % (span + 40)) - 20;
    }

    // a fixed but patternless number from 0 to 1 for each flake or leaf and trait
    function scatter(i, trait) {
        var v = Math.sin(i * 12.9898 + trait * 78.233) * 43758.5453;
        return v - Math.floor(v);
    }

    // Everything moving outside the window, seen through its four panes
    function drawWeather() {
        var view = outdoors();
        var season = view.season, time = view.time;
        var dark = time === 'night';
        var x0 = Math.round(pane.x), y0 = Math.round(pane.y), w = pane.w, h = pane.h;
        var barX = Math.round(pane.x + w / 2 - 1), barY = Math.round(pane.y + h / 2 - 1);

        lifeCtx.save();
        lifeCtx.beginPath();
        [[x0, barX], [barX + 3, x0 + w]].forEach(function (across) {
            [[y0, barY], [barY + 3, y0 + h]].forEach(function (down) {
                lifeCtx.rect(across[0], down[0], across[1] - across[0], down[1] - down[0]);
            });
        });
        lifeCtx.clip();

        if (season === 'spring' || season === 'fall') {
            var shade = dark ? '#46517c' : season === 'fall' ? '#dde2e8' : '#ffffff';
            var clouds = season === 'fall' ? [[0.05, 0.08], [0.45, 0.2], [0.8, 0.05], [0.3, 0.34]] : [[0.1, 0.12], [0.7, 0.3]];
            clouds.forEach(function (c, n) {
                var speed = season === 'fall' ? 0.05 + n * 0.01 : 0.09 + n * 0.03;
                var x = x0 + Math.round((c[0] * w + tick * speed) % (w + 24)) - 20;
                var y = y0 + Math.round(c[1] * h);
                rect(lifeCtx, shade, x, y, 18, 4);
                rect(lifeCtx, shade, x + 4, y - 3, 9, 3);
                rect(lifeCtx, shade, x + 3, y + 4, 12, 1);
            });
        }

        // a distant bird or two in spring; in summer just one, now and then
        if (!dark && (season === 'spring' || season === 'summer')) {
            var lap = season === 'spring' ? w * 2 : w * 5;
            (season === 'spring' ? [[0, 0], [-9, 5]] : [[0, 0]]).forEach(function (b, n) {
                var x = x0 + Math.round((w * 0.3 + tick * 0.35) % lap) + b[0];
                var y = y0 + Math.round(h * 0.28 + Math.sin((tick + n * 9) / 14) * 2) + b[1];
                var lift = Math.floor((tick + n) / 4) % 2 ? -1 : 1;
                rect(lifeCtx, '#2b3152', x, y, 1, 1);
                [1, 2].forEach(function (d) {
                    rect(lifeCtx, '#2b3152', x - d, y + lift * d, 1, 1);
                    rect(lifeCtx, '#2b3152', x + d, y + lift * d, 1, 1);
                });
            });
        }

        // snow in winter, leaves in fall; each has its own speed so they never fall in rows
        if (season === 'winter' || season === 'fall') {
            var snow = season === 'winter';
            var count = Math.round(w * h / (snow ? 170 : 420));
            for (var i = 0; i < count; i++) {
                var near = i % 6 === 0;
                var size = near ? 2 : 1;
                var wide = snow ? size : 2;
                var speed = (near ? 0.34 : 0.14) + scatter(i, 1) * 0.12;
                var sway = snow ? Math.sin(tick / 24 + i) * 2 : Math.sin(tick / 11 + i) * 5;
                var fx = x0 + Math.round(scatter(i, 2) * (w - wide) + sway);
                var fy = y0 + Math.floor(((i + scatter(i, 3)) / count * h + tick * speed) % h);
                if (snow) {
                    rect(lifeCtx, dark ? '#e3e9f7' : '#ffffff', fx, fy, size, size);
                } else {
                    // a leaf tips from flat to edge-on as it falls
                    var flat = Math.floor((tick + i * 5) / 6) % 2;
                    rect(lifeCtx, ['#c4532f', '#e8793f', '#d8932f', '#9c3b2e'][i % 4], fx, fy, flat ? 2 : 1, flat ? 1 : 2);
                }
            }
        }
        lifeCtx.restore();
    }

    function drawLife() {
        var w = life.width;
        lifeCtx.clearRect(0, 0, w, life.height);
        if (!secretMode) {
            if (pane) drawWeather();
            return;
        }

        if (lampOn) {
            [[0.06, 10, 0.12], [0.3, 4, 0.08], [0.55, 17, 0.1], [0.76, 7, 0.14], [0.93, 28, 0.09]].forEach(function (c) {
                var x = wrap(c[0] * w, c[2], w);
                rect(lifeCtx, '#ffffff', x, c[1], 18, 4);
                rect(lifeCtx, '#ffffff', x + 4, c[1] - 3, 9, 3);
                rect(lifeCtx, '#e3f1fa', x + 2, c[1] + 4, 16, 1);
            });
            // a small flock, wings beating out of step with each other
            [[0, 0], [-7, 4], [-12, -2], [-20, 3]].forEach(function (b, n) {
                var x = wrap(w * 0.04 + b[0], 0.55, w);
                var y = 24 + b[1] + Math.round(Math.sin((tick + n * 9) / 11) * 2);
                var lift = Math.floor((tick + n) / 3) % 2 ? -1 : 1;
                rect(lifeCtx, '#2b3152', x, y, 1, 1);
                [1, 2].forEach(function (d) {
                    rect(lifeCtx, '#2b3152', x - d, y + lift * d, 1, 1);
                    rect(lifeCtx, '#2b3152', x + d, y + lift * d, 1, 1);
                });
            });
        } else {
            var top = Math.round(lifeBack * 0.5);
            var height = Math.max(8, lifeBack - top - 6);
            var reach = Math.max(30, Math.round(w * 0.27));
            for (var i = 0; i < 28; i++) {
                // half on each side of the computer, each wandering on its own loop
                var home = (i * 37) % reach;
                if (i % 2) home = w - reach + home;
                var x = Math.round(home + Math.sin(tick / (17 + i % 5) + i) * 7);
                var y = Math.round(top + (i * 53) % height + Math.cos(tick / (13 + i % 7) + i * 2) * 4);
                var bright = Math.sin(tick / 6 + i * 1.7);
                if (bright < -0.3) continue;
                if (bright > 0.4) rect(lifeCtx, 'rgba(220, 255, 120, .25)', x - 1, y - 1, 3, 3);
                rect(lifeCtx, bright > 0.4 ? '#f4ff9a' : '#a9c45a', x, y, 1, 1);
            }
        }
    }

    function startLife() {
        if (lifeTimer || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        lifeTimer = setInterval(function () {
            tick++;
            drawLife();
        }, 100);
    }

    function drawStudy() {
        var page = document.body.offsetHeight;
        var w = scene.width = Math.ceil(document.documentElement.clientWidth / SCALE);
        var h = scene.height = Math.ceil(page / SCALE);
        scene.style.width = w * SCALE + 'px';
        scene.style.height = h * SCALE + 'px';
        seed = 1986;
        life.width = w;
        life.height = h;
        life.style.width = scene.style.width;
        life.style.height = scene.style.height;

        function art(px) { return Math.round(px / SCALE); }
        var system = document.querySelector('.system').getBoundingClientRect();
        var things = document.querySelector('.peripherals').getBoundingClientRect();
        var back = art(system.bottom + window.scrollY) - 6;
        var front = art(things.bottom + window.scrollY) + 1;
        var computer = art(system.width);
        var side = Math.floor((w - computer) / 2); // room either side of the computer
        var floor = h - 4;
        lifeBack = back;
        pane = null;

        if (secretMode) {
            drawValley(w, h, back, side, lampOn);
        } else {
            // wallpaper and floorboards
            rect(ctx, '#3f4a3c', 0, 0, w, h);
            for (var x = 5; x < w; x += 18) {
                rect(ctx, '#465242', x, 0, 6, h);
                for (var y = 8; y < h; y += 18) rect(ctx, '#5d6752', x + 2, y, 2, 2);
            }
            rect(ctx, '#4a2d1c', 0, front + 24, w, h - front - 24);
            for (y = front + 24, x = 0; y < h; y += 8, x += 31) {
                rect(ctx, '#321d12', 0, y, w, 1);
                for (var px = x % 63; px < w; px += 63) rect(ctx, '#321d12', px, y, 1, 8);
            }

            // across the room: a tall bookcase on the left, a big window on the right
            if (side > 24) {
                var shelves = Math.min(side - 6, 72);
                bookcase(Math.round((side - shelves) / 2) - 1, -8, shelves, floor + 8);
                var glass = Math.min(side - 26, 64);
                if (glass > 16) {
                    pane = { x: w - Math.round(side / 2) - Math.round(glass / 2), y: 14, w: glass, h: Math.max(40, back - 36) };
                    windowView(pane.x, pane.y, pane.w, pane.h);
                }
            }
        }

        // the desk, and what lives on it beside the computer
        var deskW = Math.min(w - 8, computer + 190);
        var deskX = Math.round((w - deskW) / 2);
        // In the valley the desk is drawn apart, so night can dim it without dimming the sky twice
        var scenery = ctx;
        if (secretMode) {
            var layer = document.createElement('canvas');
            layer.width = w;
            layer.height = h;
            ctx = layer.getContext('2d');
        }
        deskFront(deskX, front, deskW, floor);
        deskTop(deskX, back, front, deskW);
        rect(ctx, 'rgba(30, 15, 8, .35)', w / 2 - computer / 2 - 3, back + 6, computer + 6, 3);

        // lights out: dim the room, though the screen keeps glowing
        if (!lampOn) {
            ctx.globalCompositeOperation = secretMode ? 'source-atop' : 'source-over';
            var night = 'rgba(8, 10, 30, .55)';
            if (pane && !secretMode) {
                rect(ctx, night, 0, 0, w, pane.y);
                rect(ctx, night, 0, pane.y + pane.h, w, h - pane.y - pane.h);
                rect(ctx, night, 0, pane.y, pane.x, pane.h);
                rect(ctx, night, pane.x + pane.w, pane.y, w - pane.x - pane.w, pane.h);
            } else {
                rect(ctx, night, 0, 0, w, h);
            }
            ctx.globalCompositeOperation = 'source-over';
        }
        if (secretMode) {
            scenery.drawImage(ctx.canvas, 0, 0);
            ctx = scenery;
        }
        lampButton.style.filter = cat.style.filter = lampOn ? '' : 'brightness(.6)';
        lampButton.hidden = cat.hidden = true;

        var room = Math.min(side, 95); // desk space showing on each side
        var rest = back + 9;
        if (room >= 38) {
            var right = Math.round(w / 2 + computer / 2 + room / 2);
            // lamp: 44x46 art pixels at 4x; cat: 64x40 at 3x
            var lampX = (right + 6) * SCALE, lampY = rest * SCALE;
            if (lampOn && !secretMode) glow(right + 6, rest - 20, 30); // daylight needs no glow
            place(lampButton, lampX - 88, lampY - 180);
            place(cat, (right - 7) * SCALE - 96, (front - 2) * SCALE - 120);
        }
        drawLife();
    }

    drawLamp();
    drawCat();
    drawStudy();
    startLife();

    // redraw when the hour or the season moves on while the page is open
    var lastView = JSON.stringify(outdoors());
    setInterval(function () {
        var view = JSON.stringify(outdoors());
        if (view !== lastView) {
            lastView = view;
            drawStudy();
        }
    }, 60000);
    window.addEventListener('resize', drawStudy);
    window.addEventListener('load', drawStudy);
    if (window.ResizeObserver) new ResizeObserver(drawStudy).observe(document.querySelector('.desk'));
})();
