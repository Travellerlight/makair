/**
 * A generic circular buffer implementation for efficient waveform data storage.
 * Provides O(1) insertion and maintains a fixed-size window of recent data.
 */
export class CircularBuffer<T> {
  private buffer: T[];
  private head: number = 0;
  private tail: number = 0;
  private count: number = 0;
  private readonly capacity: number;

  constructor(capacity: number) {
    if (capacity <= 0) {
      throw new Error('CircularBuffer capacity must be positive');
    }
    this.capacity = capacity;
    this.buffer = new Array<T>(capacity);
  }

  /**
   * Add an item to the buffer. If full, overwrites the oldest item.
   */
  push(item: T): void {
    this.buffer[this.tail] = item;
    this.tail = (this.tail + 1) % this.capacity;

    if (this.count < this.capacity) {
      this.count++;
    } else {
      // Buffer is full, move head forward (overwrite oldest)
      this.head = (this.head + 1) % this.capacity;
    }
  }

  /**
   * Add multiple items to the buffer.
   */
  pushMany(items: T[]): void {
    for (const item of items) {
      this.push(item);
    }
  }

  /**
   * Get the item at the specified index (0 = oldest, length-1 = newest).
   */
  get(index: number): T | undefined {
    if (index < 0 || index >= this.count) {
      return undefined;
    }
    const actualIndex = (this.head + index) % this.capacity;
    return this.buffer[actualIndex];
  }

  /**
   * Get the newest item in the buffer.
   */
  peek(): T | undefined {
    if (this.count === 0) {
      return undefined;
    }
    const index = (this.tail - 1 + this.capacity) % this.capacity;
    return this.buffer[index];
  }

  /**
   * Get the oldest item in the buffer.
   */
  peekFirst(): T | undefined {
    if (this.count === 0) {
      return undefined;
    }
    return this.buffer[this.head];
  }

  /**
   * Remove and return the oldest item from the buffer.
   */
  shift(): T | undefined {
    if (this.count === 0) {
      return undefined;
    }
    const item = this.buffer[this.head];
    this.head = (this.head + 1) % this.capacity;
    this.count--;
    return item;
  }

  /**
   * Convert buffer contents to an array (oldest to newest order).
   */
  toArray(): T[] {
    const result: T[] = new Array(this.count);
    for (let i = 0; i < this.count; i++) {
      result[i] = this.buffer[(this.head + i) % this.capacity];
    }
    return result;
  }

  /**
   * Get the last N items from the buffer (newest items).
   */
  getLast(n: number): T[] {
    const count = Math.min(n, this.count);
    const result: T[] = new Array(count);
    const start = this.count - count;
    for (let i = 0; i < count; i++) {
      result[i] = this.buffer[(this.head + start + i) % this.capacity];
    }
    return result;
  }

  /**
   * Clear all items from the buffer.
   */
  clear(): void {
    this.head = 0;
    this.tail = 0;
    this.count = 0;
  }

  /**
   * Get the current number of items in the buffer.
   */
  get length(): number {
    return this.count;
  }

  /**
   * Check if the buffer is empty.
   */
  get isEmpty(): boolean {
    return this.count === 0;
  }

  /**
   * Check if the buffer is at full capacity.
   */
  get isFull(): boolean {
    return this.count === this.capacity;
  }

  /**
   * Get the maximum capacity of the buffer.
   */
  get maxCapacity(): number {
    return this.capacity;
  }

  /**
   * Iterate over buffer items (oldest to newest).
   */
  *[Symbol.iterator](): Iterator<T> {
    for (let i = 0; i < this.count; i++) {
      yield this.buffer[(this.head + i) % this.capacity];
    }
  }

  /**
   * Apply a function to each item and return a new array.
   */
  map<U>(fn: (item: T, index: number) => U): U[] {
    const result: U[] = new Array(this.count);
    for (let i = 0; i < this.count; i++) {
      result[i] = fn(this.buffer[(this.head + i) % this.capacity], i);
    }
    return result;
  }

  /**
   * Filter items based on a predicate.
   */
  filter(predicate: (item: T, index: number) => boolean): T[] {
    const result: T[] = [];
    for (let i = 0; i < this.count; i++) {
      const item = this.buffer[(this.head + i) % this.capacity];
      if (predicate(item, i)) {
        result.push(item);
      }
    }
    return result;
  }

  /**
   * Find the first item matching a predicate.
   */
  find(predicate: (item: T, index: number) => boolean): T | undefined {
    for (let i = 0; i < this.count; i++) {
      const item = this.buffer[(this.head + i) % this.capacity];
      if (predicate(item, i)) {
        return item;
      }
    }
    return undefined;
  }

  /**
   * Reduce buffer items to a single value.
   */
  reduce<U>(fn: (acc: U, item: T, index: number) => U, initial: U): U {
    let acc = initial;
    for (let i = 0; i < this.count; i++) {
      acc = fn(acc, this.buffer[(this.head + i) % this.capacity], i);
    }
    return acc;
  }
}
