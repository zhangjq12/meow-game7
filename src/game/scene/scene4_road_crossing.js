import Phaser from "phaser";
import { eventEmitter } from "../../eventEmitter";

const LEVELS = [
  { lanes: 2, minSpeed: 90, maxSpeed: 150, minGap: 850, maxGap: 1450 },
  { lanes: 3, minSpeed: 110, maxSpeed: 190, minGap: 700, maxGap: 1250 },
  { lanes: 4, minSpeed: 140, maxSpeed: 235, minGap: 550, maxGap: 1050 },
  { lanes: 5, minSpeed: 170, maxSpeed: 285, minGap: 400, maxGap: 850 },
  { lanes: 6, minSpeed: 200, maxSpeed: 340, minGap: 250, maxGap: 650 },
];

const PLAYER_SIZE = 64;
const PLAYER_SPEED = 340;
const PLAYER_HITBOX_WIDTH = 40;
const PLAYER_HITBOX_HEIGHT = 44;
const LANE_WIDTH = 96;
const LANE_CLEARANCE = 8;
const OBSTACLE_SIZE = LANE_WIDTH - LANE_CLEARANCE;
const MIN_PASSING_GAP = PLAYER_SIZE * 2;
const MAX_PASSING_GAP = PLAYER_SIZE * 3;
const PASSING_MARGIN = 12;
const ROADSIDE_GAP = 12;

export default class RoadCrossingScene extends Phaser.Scene {
  constructor() {
    super("startScene");
  }

  preload() {
    this.load.spritesheet("crossingMitao", "assets/mitao.png", {
      frameWidth: 240,
      frameHeight: 240,
      endFrame: 24,
    });
    this.load.image("crossingZhudou", "assets/zhudou.jpeg");
  }

  create() {
    const { width, height } = this.scale;
    this.road = this.add.graphics();
    this.player = this.add
      .sprite(width / 2, height / 2, "crossingMitao", 0)
      .setDisplaySize(PLAYER_SIZE, PLAYER_SIZE)
      .setDepth(3);

    if (!this.anims.exists("crossingMitaoIdle")) {
      this.anims.create({
        key: "crossingMitaoIdle",
        frames: this.anims.generateFrameNumbers("crossingMitao", { start: 0, end: 8 }),
        frameRate: 8,
        repeat: -1,
      });
      this.anims.create({
        key: "crossingMitaoLeft",
        frames: this.anims.generateFrameNumbers("crossingMitao", { start: 9, end: 16 }),
        frameRate: 14,
        repeat: -1,
      });
      this.anims.create({
        key: "crossingMitaoRight",
        frames: this.anims.generateFrameNumbers("crossingMitao", { start: 17, end: 24 }),
        frameRate: 14,
        repeat: -1,
      });
    }

    this.levelText = this.add
      .text(width / 2, 20, "", {
        fontFamily: "sans-serif",
        fontSize: "22px",
        color: "#ffffff",
        backgroundColor: "#18242e",
        padding: { x: 12, y: 5 },
      })
      .setOrigin(0.5, 0)
      .setDepth(5);

    this.add
      .text(width / 2, height - 20, "← / → 移动 · 躲开障碍，到达右侧", {
        fontFamily: "sans-serif",
        fontSize: "16px",
        color: "#ffffff",
        backgroundColor: "#18242e",
        padding: { x: 12, y: 5 },
      })
      .setOrigin(0.5, 1)
      .setDepth(5);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.lanes = [];
    this.startLevel(0);
  }

  restart() {
    this.scene.restart();
  }

  startLevel(index) {
    const { width, height } = this.scale;
    this.lanes.forEach(({ obstacles }) => obstacles.forEach((obstacle) => obstacle.destroy()));
    this.levelIndex = index;
    this.difficulty = LEVELS[index];
    this.playing = true;
    // 所有关卡使用相同列宽，道路居中，起终点紧邻两侧路沿。
    this.roadLeft = (width - this.difficulty.lanes * LANE_WIDTH) / 2;
    this.roadRight = width - this.roadLeft;
    this.startX = this.roadLeft - PLAYER_SIZE / 2 - ROADSIDE_GAP;
    this.finishX = this.roadRight + PLAYER_SIZE / 2 + ROADSIDE_GAP;
    this.player.setPosition(this.startX, height / 2);
    this.player.play("crossingMitaoIdle");
    this.levelText.setText(`第 ${index + 1} / ${LEVELS.length} 关`);

    this.lanes = Array.from({ length: this.difficulty.lanes }, (_, laneIndex) => ({
      x: this.roadLeft + (laneIndex + 0.5) * LANE_WIDTH,
      obstacles: [],
      velocity: 0,
      spawnIn: Phaser.Math.Between(0, 450),
    }));
    this.drawRoad();
  }

  drawRoad() {
    const { width, height } = this.scale;
    this.road.clear();
    this.road.fillStyle(0x264d43);
    this.road.fillRect(0, 0, width, height);
    this.road.fillStyle(0x343d49);
    this.road.fillRect(this.roadLeft, 0, this.roadRight - this.roadLeft, height);
    this.road.fillStyle(0x7fdaae);
    this.road.fillRect(this.roadRight, 0, 5, height);
    this.road.fillStyle(0xeac772);
    this.road.fillRect(this.roadLeft - 4, 0, 4, height);
    this.road.fillStyle(0xffffff, 0.33);

    for (let lane = 1; lane < this.lanes.length; lane += 1) {
      for (let y = 0; y < height; y += 44) {
        this.road.fillRect(this.roadLeft + lane * LANE_WIDTH - 1, y, 2, 22);
      }
    }
  }

  update(_, delta) {
    if (!this.playing) return;

    const { height } = this.scale;
    // 限制单帧位移，避免掉帧时直接跨过碰撞区域。
    const step = Math.min(delta, 33);
    const direction = Number(this.cursors.right.isDown) - Number(this.cursors.left.isDown);
    this.player.x = Phaser.Math.Clamp(
      this.player.x + direction * PLAYER_SPEED * step / 1000,
      this.startX,
      this.finishX
    );
    let animation = "crossingMitaoIdle";
    if (direction < 0) animation = "crossingMitaoLeft";
    if (direction > 0) animation = "crossingMitaoRight";
    this.player.play(animation, true);

    for (const lane of this.lanes) {
      this.updateLane(lane, step, height);
      if (
        Math.abs(this.player.x - lane.x) < (PLAYER_HITBOX_WIDTH + OBSTACLE_SIZE) / 2 &&
        lane.obstacles.some(
          (obstacle) => Math.abs(this.player.y - obstacle.y) < (PLAYER_HITBOX_HEIGHT + OBSTACLE_SIZE) / 2
        )
      ) {
        this.playing = false;
        this.player.anims.stop();
        this.levelText.setText("碰到障碍了！");
        eventEmitter.emit("fail");
        return;
      }
    }

    // 主角完整进入右侧安全区后判定过关。
    if (this.player.x >= this.finishX) {
      this.completeLevel();
    }
  }

  updateLane(lane, step, height) {
    const { minSpeed, maxSpeed, minGap, maxGap } = this.difficulty;
    const halfHeight = OBSTACLE_SIZE / 2;

    if (lane.obstacles.length) {
      const movingDown = lane.velocity > 0;
      const exitY = movingDown ? height + halfHeight : -halfHeight;
      lane.obstacles = lane.obstacles.filter((obstacle) => {
        obstacle.y += lane.velocity * step / 1000;
        // 只检查行进方向的出口，后续障碍会从更远的屏幕外驶入。
        if (movingDown ? obstacle.y <= exitY : obstacle.y >= exitY) return true;
        obstacle.destroy();
        return false;
      });
      if (!lane.obstacles.length) {
        lane.spawnIn = Phaser.Math.Between(minGap, maxGap);
      }
      return;
    }

    lane.spawnIn -= step;
    if (lane.spawnIn > 0) return;

    const fromTop = Phaser.Math.Between(0, 1) === 0;
    // 留出蜜桃横穿整个碰撞区所需的时间，再留一点操作余量。
    const crossingTime = (OBSTACLE_SIZE + PLAYER_HITBOX_WIDTH) / PLAYER_SPEED;
    const speedLimit = Math.floor(
      (MAX_PASSING_GAP - PLAYER_HITBOX_HEIGHT - PASSING_MARGIN) / crossingTime
    );
    const speed = Phaser.Math.Between(minSpeed, Math.min(maxSpeed, speedLimit));
    const minPassingGap = Math.max(
      MIN_PASSING_GAP,
      Math.ceil(PLAYER_HITBOX_HEIGHT + speed * crossingTime + PASSING_MARGIN)
    );
    lane.velocity = fromTop ? speed : -speed;
    const count = Phaser.Math.Between(1, 3);
    const entryY = fromTop ? -halfHeight : height + halfHeight;
    const offsetDirection = fromTop ? -1 : 1;
    let y = entryY;
    for (let index = 0; index < count; index += 1) {
      if (index > 0) {
        const gap = Phaser.Math.Between(0, 1) === 0
          ? 0
          : Phaser.Math.Between(minPassingGap, MAX_PASSING_GAP);
        y += offsetDirection * (OBSTACLE_SIZE + gap);
      }
      const obstacle = this.add
        .image(lane.x, y, "crossingZhudou")
        .setDisplaySize(OBSTACLE_SIZE, OBSTACLE_SIZE)
        .setDepth(2);
      lane.obstacles.push(obstacle);
    }
  }

  completeLevel() {
    this.playing = false;
    this.player.anims.stop();

    const { width, height } = this.scale;
    const nextLevel = this.levelIndex + 1;
    const finished = nextLevel === LEVELS.length;
    const shade = this.add.rectangle(0, 0, width, height, 0x10191f, 0.72).setOrigin(0);
    const panel = this.add.rectangle(width / 2, height / 2, 320, 172, 0x20353e);
    panel.setStrokeStyle(2, 0x7fdaae);
    const title = this.add
      .text(width / 2, height / 2 - 33, "恭喜您过关！", {
        fontFamily: "sans-serif",
        fontSize: "28px",
        color: "#ffffff",
      })
      .setOrigin(0.5);
    const button = this.add
      .text(width / 2, height / 2 + 35, "继续", {
        fontFamily: "sans-serif",
        fontSize: "20px",
        color: "#152c25",
        backgroundColor: "#7fdaae",
        padding: { x: 30, y: 10 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const modal = this.add.container(0, 0, [shade, panel, title, button]).setDepth(10);
    button.once("pointerup", () => {
      modal.destroy();
      if (!finished) this.startLevel(nextLevel);
    });

    if (this.levelIndex === 0) eventEmitter.emit("photo");
    if (finished) eventEmitter.emit("victory");
  }
}
