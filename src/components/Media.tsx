import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import {
	type CSSProperties,
	type ReactNode,
	type RefObject,
	useEffect,
	useRef,
	useState,
} from "react";
import { flushSync } from "react-dom";
import type { MediaItem } from "../lib/media";

/** Taller than this (width / height) counts as a phone screenshot or
 *  recording, and gets a phone's rounded screen corners. */
const PHONE = 0.75;

/** One image or video, with its caption. */
export function MediaFigure({
	item,
	onAspect,
}: {
	item: MediaItem;
	onAspect?: (aspect: number) => void;
}) {
	return (
		<figure className="media">
			<div className="media-frame">
				<MediaBox item={item} onAspect={onAspect} />
			</div>
			{item.caption && <figcaption>{item.caption}</figcaption>}
		</figure>
	);
}

/** The image or video in a box with rounded corners. The box learns the
 *  media's shape once it loads: phone-shaped media gets corners in proportion
 *  to its width, like the screen it came from; anything else a small radius. */
function MediaBox({
	item,
	onAspect,
}: {
	item: MediaItem;
	onAspect?: (aspect: number) => void;
}) {
	const [aspect, setAspect] = useState<number | null>(null);
	const learn = (w: number, h: number) => {
		if (!w || !h) return;
		setAspect(w / h);
		onAspect?.(w / h);
	};
	const imgRef = useRef<HTMLImageElement>(null);
	useEffect(() => {
		// An image loaded before hydration never fires onLoad.
		const img = imgRef.current;
		if (img?.complete) learn(img.naturalWidth, img.naturalHeight);
	}, []);

	return (
		<div
			className="media-box"
			data-shape={aspect !== null && aspect < PHONE ? "phone" : undefined}
			style={aspect ? ({ "--ar": aspect } as CSSProperties) : undefined}
		>
			{item.kind === "video" ? (
				<VideoPlayer src={item.src} onSize={learn} />
			) : (
				<Zoomable item={item} phone={aspect !== null && aspect < PHONE ? aspect : null}>
					{(name) => (
						<img
							ref={imgRef}
							src={item.src}
							alt={item.alt}
							loading="lazy"
							style={name ? { viewTransitionName: name } : undefined}
							onLoad={(e) =>
								learn(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)
							}
						/>
					)}
				</Zoomable>
			)}
		</div>
	);
}

// ── Lightbox ─────────────────────────────────────────────────────────────
// Clicking an image opens it full size in the middle of the screen. Where
// the browser has view transitions, it grows out of its place on the page
// and shrinks back. Escape, a click anywhere or the close button closes it.

/** Runs `update` as a view transition when the browser can; resolves when
 *  the animation is over. */
async function zoomTransition(update: () => void) {
	const doc = document as Document & {
		startViewTransition?: (cb: () => void) => { finished: Promise<void> };
	};
	if (!doc.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches)
		return update();
	await doc
		.startViewTransition(() => flushSync(update))
		.finished.catch(() => {});
}

function Zoomable({
	item,
	phone,
	children,
}: {
	item: MediaItem;
	/** The image's aspect ratio when it's phone-shaped, for its corners. */
	phone: number | null;
	children: (transitionName: string | undefined) => ReactNode;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const [open, setOpen] = useState(false);
	// While it moves, the image carries a view transition name: on the page
	// when closed, in the lightbox when open. Only one element may have it.
	const [moving, setMoving] = useState(false);

	const show = async () => {
		flushSync(() => setMoving(true));
		await zoomTransition(() => {
			setOpen(true);
			dialog.current?.showModal();
		});
		setMoving(false);
	};
	const hide = async () => {
		flushSync(() => setMoving(true));
		await zoomTransition(() => {
			setOpen(false);
			dialog.current?.close();
		});
		setMoving(false);
	};

	useEffect(() => {
		const d = dialog.current;
		if (!d) return;
		// Escape closes the dialog by itself; animate it back like a click.
		const onCancel = (e: Event) => {
			e.preventDefault();
			hide();
		};
		d.addEventListener("cancel", onCancel);
		return () => d.removeEventListener("cancel", onCancel);
	});

	const name = moving ? "lightbox" : undefined;
	return (
		<>
			<button
				type="button"
				className="media-zoom"
				aria-label={item.alt ? `Enlarge ${item.alt}` : "Enlarge image"}
				onClick={show}
			>
				{children(open ? undefined : name)}
			</button>
			<dialog ref={dialog} className="lightbox" aria-label={item.alt || "Image"} onClick={hide}>
				{open && (
					<>
						<img
							src={item.src}
							alt={item.alt}
							data-shape={phone ? "phone" : undefined}
							style={{ viewTransitionName: name, "--ar": phone ?? undefined } as CSSProperties}
						/>
						{item.caption && <p className="lightbox-caption">{item.caption}</p>}
						<button type="button" className="lightbox-close" aria-label="Close">
							×
						</button>
					</>
				)}
			</dialog>
		</>
	);
}

// ── Loading ──────────────────────────────────────────────────────────────
// Images load lazily by themselves (loading="lazy"). Videos don't, so they
// get their source only once they're within a screen or so of view. A video
// in a hidden carousel slide never comes near, so it waits until it's shown.

const nearCallbacks = new Map<Element, () => void>();
let nearObserver: IntersectionObserver | null = null;

/** Whether `ref`'s element has come near the screen. Stays true once it has. */
function useNear(ref: RefObject<Element | null>) {
	const [near, setNear] = useState(false);
	useEffect(() => {
		const el = ref.current;
		if (!el || near) return;
		nearObserver ??= new IntersectionObserver(
			(entries) => {
				for (const e of entries)
					if (e.isIntersecting) {
						nearCallbacks.get(e.target)?.();
						nearCallbacks.delete(e.target);
						nearObserver?.unobserve(e.target);
					}
			},
			{ rootMargin: "100% 0px" },
		);
		nearCallbacks.set(el, () => setNear(true));
		nearObserver.observe(el);
		return () => {
			nearCallbacks.delete(el);
			nearObserver?.unobserve(el);
		};
	}, [ref, near]);
	return near;
}

// ── Autoplay ─────────────────────────────────────────────────────────────
// Videos play muted and on a loop while they're on screen, one at a time:
// the one most in view. Pressing play on another makes it the one. A video
// you pause stays paused until it has left the screen. Nothing plays by
// itself for people who ask for reduced motion.

const inView = new Map<HTMLVideoElement, number>();
let current: HTMLVideoElement | null = null;
let observer: IntersectionObserver | null = null;

function watch(v: HTMLVideoElement) {
	observer ??= new IntersectionObserver(
		(entries) => {
			for (const e of entries) {
				const v = e.target as HTMLVideoElement;
				inView.set(v, e.isIntersecting ? e.intersectionRatio : 0);
				if (!e.isIntersecting) delete v.dataset.userPaused;
			}
			pick();
		},
		{ threshold: [0, 0.25, 0.5, 0.75, 1] },
	);
	inView.set(v, 0);
	observer.observe(v);
	return () => {
		observer?.unobserve(v);
		inView.delete(v);
		if (current === v) current = null;
	};
}

function pick() {
	// Keep the current video while it's still mostly on screen.
	if (current && (inView.get(current) ?? 0) >= 0.5 && !current.paused) return;
	if (current && (inView.get(current) ?? 0) < 0.5) current.pause();
	current = null;
	if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
	let best: HTMLVideoElement | null = null;
	let bestRatio = 0.5;
	for (const [v, ratio] of inView)
		if (ratio >= bestRatio && !v.dataset.userPaused) {
			best = v;
			bestRatio = ratio;
		}
	if (best) setCurrent(best);
}

function setCurrent(v: HTMLVideoElement) {
	for (const other of inView.keys()) if (other !== v) other.pause();
	current = v;
	// A browser can refuse to autoplay (iOS Low Power Mode, for one). Then the
	// video needs its controls showing, or it looks broken.
	v.play().catch(() => v.dispatchEvent(new Event("autoplayblocked")));
}

/** Whether a video has a sound track. Browsers each answer differently, and
 *  some only once it has played a little; `null` means not known yet. */
function hasAudio(v: HTMLVideoElement): boolean | null {
	const anyV = v as HTMLVideoElement & {
		audioTracks?: { length: number };
		mozHasAudio?: boolean;
		webkitAudioDecodedByteCount?: number;
	};
	if (anyV.audioTracks) return anyV.audioTracks.length > 0;
	if (typeof anyV.mozHasAudio === "boolean") return anyV.mozHasAudio;
	if (typeof anyV.webkitAudioDecodedByteCount === "number")
		return anyV.webkitAudioDecodedByteCount > 0 ? true : null;
	return null;
}

function VideoPlayer({
	src,
	onSize,
}: {
	src: string;
	onSize: (w: number, h: number) => void;
}) {
	const ref = useRef<HTMLVideoElement>(null);
	const near = useNear(ref);
	const [playing, setPlaying] = useState(false);
	const [muted, setMuted] = useState(true);
	const [audio, setAudio] = useState<boolean | null>(null);
	const [time, setTime] = useState(0);
	const [duration, setDuration] = useState(0);
	// Controls stay out of the way until the pointer is over the video, unless
	// it's stopped for good reason: you paused it, the browser wouldn't
	// autoplay it, or you asked for reduced motion and nothing autoplays.
	const [stopped, setStopped] = useState(false);

	useEffect(() => {
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) setStopped(true);
		const v = ref.current;
		if (!v) return;
		const blocked = () => setStopped(true);
		v.addEventListener("autoplayblocked", blocked);
		return () => v.removeEventListener("autoplayblocked", blocked);
	}, []);

	useEffect(() => {
		const v = ref.current;
		if (!v) return;
		// Set here, not as a prop: React doesn't reliably render `muted`, and
		// browsers only autoplay muted video.
		v.muted = true;
		// A video that loaded before hydration never fires loadedmetadata.
		if (v.readyState >= HTMLMediaElement.HAVE_METADATA) metadata(v);
		return watch(v);
	}, []);

	function metadata(el: HTMLVideoElement) {
		onSize(el.videoWidth, el.videoHeight);
		setDuration(el.duration);
		setAudio(hasAudio(el));
	}

	const v = () => ref.current;
	const toggle = () => {
		const el = v();
		if (!el) return;
		if (el.paused) {
			delete el.dataset.userPaused;
			setCurrent(el);
		} else {
			el.dataset.userPaused = "1";
			el.pause();
			setStopped(true);
		}
	};

	return (
		<div
				className="video"
				data-controls={(!playing && stopped) || undefined}
				data-sized={duration > 0 || undefined}
			>
			<video
				ref={ref}
				src={near ? src : undefined}
				loop
				playsInline
				preload="metadata"
				onClick={toggle}
				onPlay={() => {
					setPlaying(true);
					setStopped(false);
				}}
				onPause={() => setPlaying(false)}
				onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
				onLoadedMetadata={(e) => metadata(e.currentTarget)}
				onTimeUpdate={(e) => {
					setTime(e.currentTarget.currentTime);
					if (audio === null) setAudio(hasAudio(e.currentTarget));
				}}
			/>
			<div className="video-controls">
				<button
					type="button"
					className="video-button"
					onClick={toggle}
					aria-label={playing ? "Pause" : "Play"}
				>
					{playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
				</button>
				<input
					type="range"
					className="video-seek"
					aria-label="Seek"
					min={0}
					max={duration || 0}
					step="any"
					value={time}
					style={{ "--p": duration ? time / duration : 0 } as CSSProperties}
					onChange={(e) => {
						const el = v();
						if (el) el.currentTime = Number(e.currentTarget.value);
					}}
				/>
				<span className="video-time">{clock(duration ? duration - time : 0)}</span>
				{audio && (
					<button
						type="button"
						className="video-button"
						onClick={() => {
							const el = v();
							if (el) el.muted = !el.muted;
						}}
						aria-label={muted ? "Unmute" : "Mute"}
					>
						{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
					</button>
				)}
			</div>
		</div>
	);
}

function clock(seconds: number) {
	const s = Math.max(0, Math.round(seconds));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// ── Carousel ─────────────────────────────────────────────────────────────

/** Images and videos that sit next to each other in an update: one at a
 *  time, with previous/next and a strip of thumbnails. The frame is as tall
 *  as the tallest item (up to 70% of the screen), so paging doesn't move the
 *  rest of the rail. */
export function MediaCarousel({ items }: { items: MediaItem[] }) {
	const [index, setIndex] = useState(0);
	const [aspects, setAspects] = useState<Record<number, number>>({});
	const root = useRef<HTMLElement>(null);
	const n = items.length;
	const known = Object.values(aspects);
	const stage = known.length ? Math.min(...known) : 16 / 10;

	function go(to: number) {
		const next = (to + n) % n;
		for (const v of root.current?.querySelectorAll(".media-box video") ?? [])
			(v as HTMLVideoElement).pause();
		setIndex(next);
		root.current
			?.querySelectorAll(".media-thumbs button")
			[next]?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}

	return (
		<section
			ref={root}
			className="media-carousel"
			aria-roledescription="carousel"
			aria-label={`${n} images and videos`}
			style={{ "--stage-ar": stage } as CSSProperties}
			tabIndex={0}
			onKeyDown={(e) => {
				if (e.target !== e.currentTarget) return;
				if (e.key === "ArrowLeft") go(index - 1);
				else if (e.key === "ArrowRight") go(index + 1);
				else return;
				e.preventDefault();
			}}
		>
			{items.map((item, i) => (
				<div key={item.src + i} hidden={i !== index}>
					<MediaFigure
						item={item}
						onAspect={(a) => setAspects((prev) => (prev[i] === a ? prev : { ...prev, [i]: a }))}
					/>
				</div>
			))}
			<div className="media-controls">
				<span aria-live="polite">
					{index + 1} of {n}
				</span>
				<button type="button" onClick={() => go(index - 1)} aria-label="Previous">
					←
				</button>
				<button type="button" onClick={() => go(index + 1)} aria-label="Next">
					→
				</button>
			</div>
			<div className="media-thumbs">
				{items.map((item, i) => (
					<button
						key={item.src + i}
						type="button"
						onClick={() => go(i)}
						aria-label={`Show ${i + 1} of ${n}`}
						aria-current={i === index}
					>
						{item.kind === "video" ? (
							<>
								{/* The first frame, as a thumbnail. */}
								<ThumbVideo src={item.src} />
								<span className="media-play" aria-hidden="true">
									▶
								</span>
							</>
						) : (
							<img src={item.src} alt="" loading="lazy" />
						)}
					</button>
				))}
			</div>
		</section>
	);
}

/** A video's first frame, as a carousel thumbnail. Loads when near view. */
function ThumbVideo({ src }: { src: string }) {
	const ref = useRef<HTMLVideoElement>(null);
	const near = useNear(ref);
	return (
		<video
			ref={ref}
			src={near ? `${src}#t=0.1` : undefined}
			preload="metadata"
			muted
			playsInline
			tabIndex={-1}
		/>
	);
}
