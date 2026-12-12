import { BehaviorSubject, Observable } from "rxjs";
import { type SyncableStorage, safeLocalStorage } from "./storage";

export const createStore = <T>(
	key: string,
	defaultValue: T,
	storage: SyncableStorage = safeLocalStorage,
	normalize: (value: T) => T = (value) => value,
) => {
	const read = (str: string | null) => normalize(parseData(str, defaultValue));
	const syncsAcrossTabs =
		typeof window !== "undefined" && storage.subscribe !== undefined;
	let persisted = storage.getItem(key);
	let pending: string | undefined;
	const subject = new BehaviorSubject<T>(read(persisted));
	let observers = 0;
	let stopSync: (() => void) | undefined;

	const latestValue = () => {
		if (syncsAcrossTabs && (observers === 0 || pending !== undefined)) {
			let value: string | null;
			try {
				value = storage.getItem(key);
			} catch (error) {
				if (pending !== undefined) return subject.getValue();
				throw error;
			}
			if (pending === undefined || value !== persisted) {
				pending = undefined;
				persisted = value;
				subject.next(read(value));
			}
		}
		return subject.getValue();
	};

	const observable = new Observable<T>((subscriber) => {
		if (observers === 0 && syncsAcrossTabs) {
			latestValue();
			stopSync = storage.subscribe?.(key, (newValue) => {
				persisted = newValue;
				const isRetry = newValue === pending;
				pending = undefined;
				if (!isRetry) subject.next(read(newValue));
			});
		}
		observers++;
		const subscription = subject.subscribe(subscriber);
		return () => {
			subscription.unsubscribe();
			observers--;
			if (observers === 0) stopSync?.();
		};
	});

	const persist = (value: string) => {
		try {
			storage.setItem(key, value);
		} catch {
			pending = value;
			return;
		}
		pending = undefined;
		persisted = value;
		if (syncsAcrossTabs) {
			try {
				persisted = storage.getItem(key);
			} catch {}
		}
	};

	const update = (val: T) => {
		persist(JSON.stringify(val));
		subject.next(val);
	};

	return {
		observable,
		retryPendingWrite: () => {
			if (pending !== undefined) persist(pending);
		},
		set: (val: T) => update(val),
		mutate: (transform: (prev: T) => T) => update(transform(latestValue())),
		get: () => structuredClone(latestValue()),
		destroy: () => subject.complete(),
	};
};

const parseData = <T>(str: string | null, defaultValue: T): T => {
	try {
		if (str) return JSON.parse(str);
	} catch {
		// invalid data
	}
	return defaultValue;
};
