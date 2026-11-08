const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Native zoom inputs share one target; OrbitControls owns rotation only. */
export class SmoothZoom {
    constructor(camera, element, { invalidate, reducedMotion = false, onInput = () => {} }) {
        this.camera = camera;
        this.element = element;
        this.invalidate = invalidate;
        this.onInput = onInput;
        this.target = camera.zoom;
        this.min = 0.001;
        this.max = Infinity;
        this._reducedMotion = reducedMotion;
        this.pointers = new Map();
        this.pinchDistance = null;
        this.moving = false;
        this.freshInput = false;
        this.wheel = this.wheel.bind(this);
        this.pointerDown = this.pointerDown.bind(this);
        this.pointerMove = this.pointerMove.bind(this);
        this.pointerUp = this.pointerUp.bind(this);
        element.addEventListener('wheel', this.wheel, { passive: false });
        element.addEventListener('pointerdown', this.pointerDown);
        element.addEventListener('pointermove', this.pointerMove);
        element.addEventListener('pointerup', this.pointerUp);
        element.addEventListener('pointercancel', this.pointerUp);
        element.addEventListener('lostpointercapture', this.pointerUp);
    }

    set reducedMotion(value) {
        this._reducedMotion = value;
        if (value) { this.apply(this.target); this.moving = false; }
    }

    get reducedMotion() { return this._reducedMotion; }

    setBounds(min, max) {
        this.min = Math.max(0.001, min);
        this.max = Math.max(this.min, max);
        this.target = clamp(this.target, this.min, this.max);
    }

    sync(zoom = this.camera.zoom) {
        this.target = clamp(zoom, this.min, this.max);
        this.moving = false;
    }

    apply(zoom) {
        this.camera.zoom = zoom;
        this.camera.updateProjectionMatrix();
        this.invalidate();
    }

    request(scale) {
        if (!Number.isFinite(scale) || scale <= 0) return;
        this.onInput();
        if (!this.moving) this.freshInput = true;
        this.target = clamp(this.target * scale, this.min, this.max);
        this.moving = !this._reducedMotion;
        if (this._reducedMotion) this.apply(this.target);
        else this.invalidate();
    }

    wheel(event) {
        if (!Number.isFinite(event.deltaY) || event.deltaY === 0) return;
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.element.clientHeight : 1;
        const strength = event.ctrlKey ? 1.4 : 1;
        const exponent = clamp(-event.deltaY * unit * strength * 0.0015, -0.6, 0.6);
        this.request(Math.exp(exponent));
    }

    distance() {
        const [first, second] = this.pointers.values();
        return first && second ? Math.hypot(first.x - second.x, first.y - second.y) : null;
    }

    pointerDown(event) {
        if (event.pointerType !== 'touch') return;
        this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        this.pinchDistance = this.distance();
    }

    pointerMove(event) {
        if (!this.pointers.has(event.pointerId)) return;
        this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        const next = this.distance();
        if (next > 2 && this.pinchDistance > 2) this.request(next / this.pinchDistance);
        this.pinchDistance = next;
    }

    pointerUp(event) {
        this.pointers.delete(event.pointerId);
        this.pinchDistance = this.distance();
    }

    update(deltaSeconds) {
        const current = this.camera.zoom;
        const distance = Math.log(this.target / current);
        if (Math.abs(distance) < 0.0001) {
            if (current !== this.target) this.apply(this.target);
            this.moving = false;
            return false;
        }
        let step = clamp(deltaSeconds, 0, 0.05);
        // A demand-rendered canvas can have a long idle delta on its first frame.
        if (this.freshInput) { step = Math.min(step, 1 / 60); this.freshInput = false; }
        const blend = this._reducedMotion ? 1 : 1 - Math.exp(-12 * step);
        this.apply(current * Math.exp(distance * blend));
        return true;
    }

    dispose() {
        const element = this.element;
        element.removeEventListener('wheel', this.wheel);
        element.removeEventListener('pointerdown', this.pointerDown);
        element.removeEventListener('pointermove', this.pointerMove);
        element.removeEventListener('pointerup', this.pointerUp);
        element.removeEventListener('pointercancel', this.pointerUp);
        element.removeEventListener('lostpointercapture', this.pointerUp);
        this.pointers.clear();
    }
}
