export class Config {
  name: string;

  constructor(name: string) {
    this.name = name;
  }

  static newRandom(): Config {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    let name = '';
    for (let i = 0; i < 6; i++) {
      name += chars[Math.floor(Math.random() * chars.length)];
    }
    return new Config(name);
  }

  static webRoot(): string {
    return '/';
  }

  refcardURL(): string {
    return `${Config.webRoot()}?replay=${this.name}`;
  }

  bindsURL(): string {
    return `${Config.webRoot()}configs/${this.name}.binds`;
  }
}
