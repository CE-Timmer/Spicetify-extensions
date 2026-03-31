// NAME: Pill Clock 
// AUTHOR: CE Timmer
// DESCRIPTION: System clock or music session timer with configurable format and placement.

(function playbarClockPlus() {
    if (!(Spicetify.React && Spicetify.ReactDOM && Spicetify.ReactComponent && Spicetify.Tippy && Spicetify.TippyProps)) {
        setTimeout(playbarClockPlus, 50);
        return;
    }

    const CONFIG_KEY = "playbarClock:settings";
    const DEFAULTS = {
        mode: "clock", // clock | session
        showSeconds: true,
        use24Hour: true,
        trimHours: true,
        placement: "playbar" // playbar | topbar | trackinfo
    };

    let config = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}") };
    let hoverTip = null;
    let styleInjected = false;

    function saveConfig() {
        localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    }

    function setConfig(key, value) {
        if (config[key] === value) return;
        config[key] = value;
        saveConfig();
        scheduleMount();
    }

    function cycleValue(key, values) {
        const currentIndex = values.indexOf(config[key]);
        const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % values.length;
        setConfig(key, values[nextIndex]);
    }

    function formatDuration(ms, showSeconds) {
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        if (showSeconds) {
            return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
        }
        return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    }

    function formatClock(date) {
        let output = date.toLocaleTimeString(navigator.language || navigator.languages[0], {
            hour12: !config.use24Hour,
            hour: "2-digit",
            minute: "2-digit",
            second: config.showSeconds ? "2-digit" : undefined
        });

        if (config.trimHours) {
            output = output.replace(/^0(?=\d)/, "");
        }

        return output;
    }

    function openSettingsModal() {
        if (!Spicetify.PopupModal) return;

        const SettingsContent = () => {
            const [, forceUpdate] = Spicetify.React.useReducer(v => v + 1, 0);
            const rowStyle = { display: "flex", justifyContent: "space-between", gap: "10px", alignItems: "center" };
            const btnStyle = {
                border: "none",
                borderRadius: "999px",
                padding: "6px 12px",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                background: "var(--spice-button, rgba(255,255,255,0.1))",
                color: "var(--spice-button-text, var(--spice-text))"
            };

            const modeLabel = config.mode === "clock" ? "Clock" : "Session";
            const placementLabel = {
                playbar: "Playbar",
                topbar: "Topbar",
                trackinfo: "Track info"
            }[config.placement] || "Playbar";

            function update(fn) {
                fn();
                forceUpdate();
            }

            return Spicetify.React.createElement(
                "div",
                { style: { minWidth: "320px", display: "grid", gap: "10px" } },
                Spicetify.React.createElement(
                    "div",
                    { style: rowStyle },
                    Spicetify.React.createElement("span", null, "Mode"),
                    Spicetify.React.createElement("button", { style: btnStyle, onClick: () => update(() => cycleValue("mode", ["clock", "session"])) }, modeLabel)
                ),
                Spicetify.React.createElement(
                    "div",
                    { style: rowStyle },
                    Spicetify.React.createElement("span", null, "Show Seconds"),
                    Spicetify.React.createElement("button", { style: btnStyle, onClick: () => update(() => setConfig("showSeconds", !config.showSeconds)) }, config.showSeconds ? "On" : "Off")
                ),
                Spicetify.React.createElement(
                    "div",
                    { style: rowStyle },
                    Spicetify.React.createElement("span", null, "24 Hour Format"),
                    Spicetify.React.createElement("button", { style: btnStyle, onClick: () => update(() => setConfig("use24Hour", !config.use24Hour)) }, config.use24Hour ? "24h" : "12h")
                ),
                Spicetify.React.createElement(
                    "div",
                    { style: rowStyle },
                    Spicetify.React.createElement("span", null, "Trim Leading Zero"),
                    Spicetify.React.createElement("button", { style: btnStyle, onClick: () => update(() => setConfig("trimHours", !config.trimHours)) }, config.trimHours ? "On" : "Off")
                ),
                Spicetify.React.createElement(
                    "div",
                    { style: rowStyle },
                    Spicetify.React.createElement("span", null, "Placement"),
                    Spicetify.React.createElement("button", { style: btnStyle, onClick: () => update(() => cycleValue("placement", ["playbar", "topbar", "trackinfo"])) }, placementLabel)
                )
            );
        };

        Spicetify.PopupModal.display({
            title: "System Clock Settings",
            content: Spicetify.React.createElement(SettingsContent)
        });
    }

    function ensureStyles() {
        if (styleInjected) return;
        const id = "system-clock-style";
        if (document.getElementById(id)) {
            styleInjected = true;
            return;
        }
        const style = document.createElement("style");
        style.id = id;
        style.textContent = `
            .SystemClock-container,
            .SystemClock-container * {
                -webkit-app-region: no-drag !important;
                pointer-events: auto !important;
            }
        `;
        document.head.appendChild(style);
        styleInjected = true;
    }

    const Clock = Spicetify.React.memo(() => {
        const [now, setNow] = Spicetify.React.useState(new Date());
        const [sessionMs, setSessionMs] = Spicetify.React.useState(0);
        const lastTickRef = Spicetify.React.useRef(Date.now());

        Spicetify.React.useEffect(() => {
            const timer = setInterval(() => {
                const current = Date.now();
                const delta = current - lastTickRef.current;
                lastTickRef.current = current;

                const playing = Spicetify.Player && typeof Spicetify.Player.isPlaying === "function" && Spicetify.Player.isPlaying();
                if (playing) {
                    setSessionMs(prev => prev + delta);
                }

                setNow(new Date(current));
            }, 500);

            return () => clearInterval(timer);
        }, []);

        const displayText = config.mode === "session" ? formatDuration(sessionMs, config.showSeconds) : formatClock(now);

        return Spicetify.React.createElement(
            "button",
            {
                type: "button",
                onClick: e => {
                    e.stopPropagation();
                    openSettingsModal();
                },
                onMouseDown: e => {
                    e.stopPropagation();
                },
                onPointerDown: e => {
                    e.stopPropagation();
                },
                onMouseUp: e => {
                    e.stopPropagation();
                    openSettingsModal();
                },
                style: {
                    all: "unset",
                    boxSizing: "border-box",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    whiteSpace: "nowrap",
                    height: "24px",
                    minWidth: "fit-content",
                    padding: "0 10px",
                    borderRadius: "999px",
                    fontWeight: 600,
                    fontSize: "12px",
                    lineHeight: "1",
                    fontVariantNumeric: "tabular-nums",
                    cursor: "pointer",
                    pointerEvents: "auto",
                    WebkitAppRegion: "no-drag",
                    background: "color-mix(in srgb, var(--spice-main) 62%, transparent)",
                    backdropFilter: "blur(8px) saturate(120%)",
                    border: "1px solid color-mix(in srgb, var(--spice-text) 32%, transparent)",
                    boxShadow: "0 0 0 1px color-mix(in srgb, var(--spice-text) 10%, transparent), 0 0 16px color-mix(in srgb, var(--spice-text) 18%, transparent)",
                    color: "var(--spice-text)"
                }
            },
            displayText
        );
    });

    function getTopbarTarget() {
        const topbarRight = document.querySelector(".main-topBar-topbarContentRight");
        if (topbarRight && topbarRight.parentElement) {
            return {
                parent: topbarRight.parentElement,
                beforeNode: topbarRight.parentElement.firstChild
            };
        }

        const market = document.querySelector("a[href='/marketplace'], a[href$='marketplace']");
        const search = document.querySelector("[data-testid='search-input'], .x-searchInput-searchInputContainer, .main-topBar-searchBar");
        if (market && search && market.parentElement === search.parentElement) {
            return {
                parent: market.parentElement,
                beforeNode: market.parentElement.firstChild
            };
        }

        const topbar = document.querySelector(".main-topBar-topbarContent, .main-topBar-container");
        if (topbar) {
            return {
                parent: topbar,
                beforeNode: topbar.firstChild
            };
        }

        return null;
    }

    function getTrackInfoTarget() {
        const nowPlayingWidget = document.querySelector("[data-testid='now-playing-widget'], .main-nowPlayingWidget-nowPlaying");
        if (!nowPlayingWidget) return null;

        const container = nowPlayingWidget.querySelector(".main-trackInfo-container");
        if (!container) return null;

        const overlays = Array.from(container.querySelectorAll(".YYmTN6oMlwTkSXJ0 .main-trackInfo-overlay"));
        const bottomOverlay = overlays.find(el => el.querySelector(".main-trackInfo-contentWrapper"));
        const overlay = bottomOverlay || overlays[overlays.length - 1] || null;
        if (!overlay) return null;
        return {
            parent: overlay,
            beforeNode: null
        };
    }

    function getPlaybarTarget() {
        const extraControls = document.querySelector(".main-nowPlayingBar-extraControls");
        if (!extraControls) return null;

        return {
            parent: extraControls,
            beforeNode: extraControls.firstChild
        };
    }

    function resolveTarget() {
        if (config.placement === "topbar") return getTopbarTarget();
        if (config.placement === "trackinfo") return getTrackInfoTarget();
        return getPlaybarTarget();
    }

    let mountQueued = false;

    function mountClock() {
        ensureStyles();
        const target = resolveTarget();
        if (!target || !target.parent) return;

        if (config.placement === "trackinfo") {
            target.parent.style.display = "flex";
            target.parent.style.alignItems = "center";
            target.parent.style.width = "100%";

            const trackInfoRoot =
                target.parent.closest(".main-trackInfo-container") ||
                target.parent.closest("[data-testid='now-playing-widget']") ||
                target.parent;
            const trackInfoText = trackInfoRoot.querySelector(".BNf2Xbd3qYwZdYVY");
            if (trackInfoText) {
                trackInfoText.style.fontSize = "var(--encore-text-size-smaller)";
            }
        }

        let container = document.querySelector(".SystemClock-container");
        if (!container || container.tagName !== "SPAN") {
            if (container && container.parentElement) {
                container.parentElement.removeChild(container);
            }
            container = document.createElement("span");
            container.className = "SystemClock-container";
        }

        if (config.placement === "trackinfo") {
            container.style.marginLeft = "auto";
            container.style.paddingLeft = "8px";
            container.style.marginTop = "0";
            container.style.verticalAlign = "";
            container.style.position = "relative";
            container.style.right = "";
            container.style.top = "";
            container.style.transform = "";
        } else {
            container.style.marginLeft = "0";
            container.style.paddingLeft = "0";
            container.style.marginTop = "0";
            container.style.verticalAlign = "";
            container.style.position = "relative";
            container.style.right = "";
            container.style.top = "";
            container.style.transform = "";
        }
        container.style.display = "inline-flex";
        container.style.alignItems = "center";
        container.style.pointerEvents = "auto";
        container.style.webkitAppRegion = "no-drag";
        container.style.position = "relative";
        container.style.zIndex = config.placement === "topbar" ? "20" : "1";

        if (container.parentElement !== target.parent) {
            target.parent.insertBefore(container, target.beforeNode || null);
        } else if (target.beforeNode && container.nextSibling !== target.beforeNode) {
            target.parent.insertBefore(container, target.beforeNode);
        }

        Spicetify.ReactDOM.render(Spicetify.React.createElement(Clock), container);

        if (!hoverTip || hoverTip.reference !== container) {
            if (hoverTip) hoverTip.destroy();
            hoverTip = Spicetify.Tippy(container, {
                ...Spicetify.TippyProps,
                content: "System Clock (click for settings)"
            });
        }
    }

    function scheduleMount() {
        if (mountQueued) return;
        mountQueued = true;
        requestAnimationFrame(() => {
            mountQueued = false;
            mountClock();
        });
    }

    function attachObserver() {
        const root = document.body;
        if (!root) {
            setTimeout(attachObserver, 250);
            return;
        }

        mountClock();

        const observer = new MutationObserver(() => {
            const container = document.querySelector(".SystemClock-container");
            if (!container || !container.firstElementChild) {
                scheduleMount();
                return;
            }

            const target = resolveTarget();
            if (!target || !target.parent || container.parentElement !== target.parent) {
                scheduleMount();
            }
        });

        observer.observe(root, { childList: true, subtree: true });
    }

    attachObserver();
})();
