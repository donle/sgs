'use strict';
const fs = require('fs');
const path = require('path');
const Module = require('module');

const repoRoot = path.resolve(__dirname, '..');
const srcRoot = path.join(repoRoot, 'src');
let ts;
try {
  ts = require('typescript');
} catch (e) {
  ts = require(path.join(repoRoot, 'src/ui/platforms/desktop/node_modules/typescript'));
}

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (/^(core|server|languages|ui)\//.test(request)) {
    request = path.join(srcRoot, request);
  }
  try {
    return originalResolve.call(this, request, parent, isMain, options);
  } catch (e) {
    for (const ext of ['.ts', '.tsx']) {
      try {
        return originalResolve.call(this, request + ext, parent, isMain, options);
      } catch (err) {}
    }
    for (const ext of ['.ts', '.tsx']) {
      try {
        return originalResolve.call(this, path.join(request, 'index' + ext), parent, isMain, options);
      } catch (err) {}
    }
    throw e;
  }
};
for (const ext of ['.ts', '.tsx']) {
  Module._extensions[ext] = function (mod, filename) {
    const source = fs.readFileSync(filename, 'utf8');
    const output = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2019,
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
        esModuleInterop: true,
        jsx: ts.JsxEmit.React,
        allowSyntheticDefaultImports: true,
      },
      fileName: filename,
    }).outputText;
    mod._compile(output, filename);
  };
}

const { Sanguosha } = require('core/game/engine');
Sanguosha.initialize();
const { SkillLoader } = require('core/game/package_loader/loader.skills');
const { ServerPlayer } = require('core/player/player.server');
const { CharacterLoader } = require('core/game/package_loader/loader.characters');
const { PlayerCardsArea, PlayerRole } = require('core/player/player_props');
const { ActiveSkill, TriggerSkill } = require('core/skills/skill');
const { GameMode } = require('core/shares/types/room_props');
const { CharacterGender, CharacterNationality } = require('core/characters/character');
const { GameEventIdentifiers } = require('core/event/event');
const { EventPacker } = require('core/event/event_packer');
const { PlayerPhase } = require('core/game/stage_processor');
const {
  handleAskForChoosingCardAvailableTargetEvent,
  handleAskForChoosingCardFallback,
  handleAskForChoosingOptionsFallback,
} = require('core/ai/skills/generic/choice_handlers');
const cards = require('core/game/package_loader/loader.cards').CardLoader.getInstance().getAllCards();

const CHARACTER_AI_SKILLS = [
  'anguo',
  'anxu',
  'baijia',
  'baiyi',
  'baiyin',
  'baonve',
  'baoshu',
  'bazhan',
  'beishui',
  'bihuo',
  'bingyi',
  'bingzheng',
  'biyue',
  'boming',
  'botu',
  'boyan',
  'buyi',
  'chaofeng',
  'chenglve',
  'chengxiang',
  'chengzhang',
  'chongzhen',
  'choujue',
  'chuanshu',
  'chuhai',
  'chunlao',
  'cuijian',
  'cuike',
  'cuirui',
  'danlao',
  'danshou',
  'daoshu',
  'dawu',
  'dimeng',
  'dinghan',
  'duanfa',
  'dujiang',
  'duliang',
  'duodao',
  'duoji',
  'duorui',
  'enyuan',
  'faen',
  'fangquan',
  'fangzhu',
  'fanjian',
  'fankui',
  'fanxiang',
  'feijun',
  'fencheng',
  'fengliang',
  'fenglve',
  'fenji',
  'fenli',
  'fenwei',
  'fenxun',
  'fuli',
  'fuman',
  'ganglie',
  'ganlu',
  'god_huishi',
  'god_huishi_sec',
  'god_tianyi',
  'gongqi',
  'gongxin',
  'guanxing',
  'guicai',
  'guidao',
  'guixin',
  'guolun',
  'guose',
  'guzheng',
  'hanzhan',
  'haoshi',
  'hongju',
  'hongyi',
  'hongyuan',
  'huairou',
  'huaiyi',
  'huangtian',
  'huashen',
  'huituo',
  'hujia',
  'hunzi',
  'j3_zongshi',
  'jianchu',
  'jiang',
  'jiangchi',
  'jianxiong',
  'jianyan',
  'jianyu',
  'jianzhan',
  'jiaojin',
  'jiefan',
  'jieming',
  'jieyin',
  'jieying',
  'jiezhen',
  'jiezhong',
  'jigong',
  'jijie',
  'jijun',
  'jilve',
  'jingce',
  'jinglve',
  'jishe',
  'jiuyuan',
  'jiyu',
  'jiyuan',
  'jizhi',
  'juece',
  'juesi',
  'jueyan',
  'jujian',
  'junxing',
  'jushou',
  'juyi',
  'kannan',
  'keji',
  'kuangbi',
  'kuangfeng',
  'kuangfu',
  'kuanggu',
  'kurou',
  'leiji',
  'lianpo',
  'lianying',
  'liegong',
  'lieren',
  'lihun',
  'lihuo',
  'liji',
  'lijian',
  'limu',
  'liubei_shichou',
  'liuli',
  'liushi',
  'liyu',
  'longyin',
  'luanwu',
  'luoshen',
  'luoyi',
  'luoying',
  'lveming',
  'mangqing',
  'mieji',
  'mingce',
  'mingjian',
  'minsi',
  'mizhao',
  'mobile_yizheng',
  'mou_keji',
  'mou_zhiheng',
  'moucuan',
  'mouli',
  'niepan',
  'paiyi',
  'piaoling',
  'pindi',
  'pingjian',
  'pingkou',
  'pingxiang',
  'pojun',
  'poshi',
  'powei',
  'poxi',
  'poxiang',
  'qiangxi',
  'qiangzhi',
  'qianxi',
  'qianxin',
  'qianxun',
  'qiaobian',
  'qiaomeng',
  'qiaoshi',
  'qiaoshuo',
  'qieting',
  'qimou',
  'qingce',
  'qingjian',
  'qingnang',
  'qingxi',
  'qingyu',
  'qinxue',
  'qiuyuan',
  'qixing',
  'quanfeng',
  'quanji',
  'quhu',
  'quji',
  'rende',
  'renxin',
  'ruoyu',
  'sanyao',
  'shameng',
  'shanli',
  'shebian',
  'shelie',
  'shenduan',
  'shenfen',
  'shenshi',
  'shensu',
  'shenxing',
  'shifei',
  'shoufu',
  'sidi',
  'sishu',
  'songci',
  'songsang',
  'songshu',
  'songwei',
  'std_xuanfeng',
  'tanbei',
  'tiandu',
  'tiansuan',
  'tianxiang',
  'tianyi',
  'tieji',
  'tishen',
  'tongji',
  'tunjun',
  'tuntian',
  'tuxi',
  'wangxi',
  'wanlan',
  'wanwei',
  'weikui',
  'weimeng',
  'wengua',
  'wuji',
  'wulie',
  'wuqian',
  'wurong',
  'wuyuan',
  'xiangshu',
  'xiansi',
  'xiantu',
  'xianzhen',
  'xianzhou',
  'xin_yinju',
  'xingshang',
  'xingshuai',
  'xingxue',
  'xingxue_ex',
  'xinsheng',
  'xionghuo',
  'xiongluan',
  'xiongyi',
  'xuanfeng',
  'xuanhuo',
  'xuehen',
  'xueyi',
  'xuezhao',
  'xunxun',
  'xushen',
  'yajiao',
  'yangwei',
  'yanyu',
  'yanzhu',
  'yanzhu_ex',
  'yaoming',
  'yeyan',
  'yiji',
  'yijiao',
  'yijue',
  'yingba',
  'yinghun',
  'yongjin',
  'yonglve',
  'yuce',
  'zaiqi',
  'zaoxian',
  'zengdao',
  'zenhui',
  'zhafu',
  'zhanhuo',
  'zhanyi',
  'zhanyuan',
  'zhaoxin',
  'zhenliang',
  'zhi_qiai',
  'zhi_sanchen',
  'zhiba',
  'zhiji',
  'zhijian',
  'zhiman',
  'zhiyan',
  'zhiyu',
  'zhongyong',
  'zhoufu',
  'zhuangrong',
  'zhuhai',
  'zhuikong',
  'zhuiyi',
  'zili',
  'zishou',
  'ziyuan',
  'zongxuan',
  'zunwei',
  'zuoding',
];

const cardNames = [
  'slash',
  'jink',
  'peach',
  'guohechaiqiao',
  'wuzhongshengyou',
  'duel',
  'lebusishu',
  'nanmanruqing',
  'baguazhen',
  'zhuque',
  'shunshouqianyang',
  'fire_attack',
  'alcohol',
  'tiesuolianhuan',
];
function findCard(name) {
  return cards.find(c => c.Name === name || c.GeneralName === name);
}
const slashCard = findCard('slash');
const jinkCard = findCard('jink');
const equipCards = cards.filter(c => c.BaseType === 1).slice(0, 4);
const diamondCard = cards.find(c => c.Suit === 3 && c.BaseType !== 1) || cards.find(c => c.Suit === 3) || slashCard;
const blackTrickCard = cards.find(c => c.GeneralName === 'guohechaiqiao') || findCard('duel');
const redCard = cards.find(c => c.isRed && c.isRed()) || slashCard;

function makeWorld() {
  const characters = CharacterLoader.getInstance()
    .getAllCharacters()
    .filter(c => c != null);
  const character = characters[0];
  const createPlayer = (id, role, position) => {
    const p = new ServerPlayer(id, id, position, character && character.Id);
    p.Hp = 4;
    p.MaxHp = 4;
    p.Role = role;
    p.Gender = CharacterGender.Male;
    p.Nationality = CharacterNationality.Wei;
    p.status = 'online';
    return p;
  };
  const ai = createPlayer('ai', PlayerRole.Rebel, 0);
  const friend = createPlayer('friend', PlayerRole.Rebel, 1);
  const enemy = createPlayer('enemy', PlayerRole.Lord, 2);
  const enemy2 = createPlayer('enemy2', PlayerRole.Loyalist, 3);
  const players = [ai, friend, enemy, enemy2];
  const giveCard = (player, area, card) => {
    if (card && !player.getCardIds(area).includes(card.Id)) {
      player.getCardIds(area).push(card.Id);
    }
  };
  for (const name of cardNames) {
    giveCard(ai, PlayerCardsArea.HandArea, findCard(name));
  }
  giveCard(ai, PlayerCardsArea.HandArea, diamondCard);
  giveCard(ai, PlayerCardsArea.HandArea, redCard);
  giveCard(ai, PlayerCardsArea.HandArea, blackTrickCard);
  for (const equip of equipCards) {
    giveCard(ai, PlayerCardsArea.EquipArea, equip);
  }
  giveCard(friend, PlayerCardsArea.HandArea, slashCard);
  giveCard(friend, PlayerCardsArea.HandArea, jinkCard);
  for (let i = 0; i < 3; i++) {
    giveCard(enemy, PlayerCardsArea.HandArea, jinkCard);
    giveCard(enemy, PlayerCardsArea.HandArea, slashCard);
  }
  giveCard(enemy2, PlayerCardsArea.HandArea, peachCard());
  ai.getCardIds(PlayerCardsArea.OutsideArea, 'quanji').push(slashCard.Id);

  const state = {
    flags: {},
    marks: { ai: { wrath: 4 } },
    analyticsDrop: {},
    currentPlayer: ai,
    currentPhasePlayer: ai,
    currentPhase: 3,
  };
  const room = {
    Info: { gameMode: GameMode.Standard, cardExtensions: [], characterExtensions: [] },
    Players: players,
    AlivePlayers: players,
    get CurrentPlayer() {
      return state.currentPlayer;
    },
    set CurrentPlayer(value) {
      state.currentPlayer = value;
    },
    get CurrentPhasePlayer() {
      return state.currentPhasePlayer;
    },
    set CurrentPhasePlayer(value) {
      state.currentPhasePlayer = value;
    },
    get CurrentPhasePlayerPhase() {
      return state.currentPhase;
    },
    getPlayerById(id) {
      const player = players.find(p => p.Id === id);
      if (!player) {
        throw new Error('Unknown player ' + id);
      }
      return player;
    },
    getOtherPlayers(id) {
      return players.filter(p => p.Id !== id);
    },
    getAlivePlayersFrom() {
      return players.slice();
    },
    getAlivePlayers() {
      return players.slice();
    },
    getOtherPlayersFrom(id) {
      return players.filter(p => p.Id !== id);
    },
    getAllPlayersFrom() {
      return players.slice();
    },
    canDropCard() {
      return true;
    },
    canAttack() {
      return true;
    },
    canUseCardTo() {
      return true;
    },
    isAvailableTarget() {
      return true;
    },
    canPlaceCardTo() {
      return true;
    },
    withinAttackDistance() {
      return true;
    },
    distanceBetween() {
      return 1;
    },
    canPindian() {
      return true;
    },
    isCardOnProcessing() {
      return false;
    },
    isCardInDropStack() {
      return false;
    },
    getFlag(id, name) {
      return state.flags[id + ':' + name];
    },
    setFlag(id, name, value) {
      state.flags[id + ':' + name] = value;
    },
    removeFlag(id, name) {
      delete state.flags[id + ':' + name];
    },
    getMark(id, mark) {
      const m = state.marks[id];
      return m && m[mark] !== undefined ? m[mark] : mark === 10 ? 4 : 0;
    },
    addMark() {},
    removeMark() {},
    addInvisibleMark() {},
    getInvisibleMark() {
      return 0;
    },
    removeInvisibleMark() {},
    getRoomInfo() {
      return { gameMode: GameMode.Standard };
    },
    CommonRules: {
      canUseCard() {
        return true;
      },
      canUseCardTo() {
        return true;
      },
      getCardUsableTimes() {
        return 1;
      },
      getCardAdditionalNumberOfTargets() {
        return 0;
      },
      getPlayerCommonRules() {
        return {};
      },
      getBaseHoldCardNumber() {
        return 4;
      },
      addAdditionalHoldCardNumber() {},
      addCardUsableTimes() {},
    },
    Analytics: {
      getDamageRecord() {
        return [];
      },
      getRecordEvents() {
        return [];
      },
      getCardDropRecord(id) {
        return state.analyticsDrop[id] || [];
      },
      getCardLostRecord() {
        return [];
      },
      getCardUseRecord() {
        return [];
      },
    },
    turnOver() {},
    loseHp() {},
    drawCards() {},
    recover() {},
    changeMaxHp() {},
    useCard() {},
    useSkill() {},
    dropCards() {},
    moveCards() {},
    obtainSkill() {},
    loseSkill() {},
    judge() {},
    doAskForCommonly() {
      return Promise.resolve({});
    },
    notify() {},
    doNotify() {},
    broadcast() {},
    putCards() {},
    getCards() {
      return [];
    },
    findCardsByMatcherFrom() {
      return [];
    },
    canUseCard() {
      return true;
    },
    sortPlayersByPosition() {},
    endPhase() {},
    skip() {},
    changeArmor() {},
    refreshPlayerOnceSkill() {},
    syncGameCommonRules(fn) {
      try {
        typeof fn === 'function' && fn({});
      } catch (e) {}
    },
  };
  return { room, players, ai, friend, enemy, enemy2, state };
}
function peachCard() {
  return findCard('peach') || slashCard;
}

const world = makeWorld();
const { room, ai, friend, enemy, enemy2, state } = world;
const skillLoader = SkillLoader.getInstance();
const allSkills = skillLoader.getAllSkills();
const byName = name => allSkills.find(s => s.Name === name);

const failures = [];
const assert = (condition, message) => {
  if (!condition) {
    failures.push(message);
  }
};

assert(CHARACTER_AI_SKILLS.length === 300, 'expected 300 character AI skills');
for (const name of CHARACTER_AI_SKILLS) {
  const skill = byName(name);
  assert(!!skill, `missing skill ${name}`);
  if (skill) {
    const aiTrigger = skill.tryToCallAiTrigger();
    assert(!!aiTrigger, `missing dedicated AI trigger for ${name}`);
    assert(
      aiTrigger && !['GenericActiveSkillTrigger', 'GenericTriggerSkillTrigger'].includes(aiTrigger.constructor.name),
      `fallback AI trigger still mounted for ${name}`,
    );
  }
}

const phaseEvent = (playerId, toStage) =>
  EventPacker.createIdentifierEvent(GameEventIdentifiers.PhaseStageChangeEvent, { playerId, toStage });
const phaseChangeEvent = (toPlayer, to) =>
  EventPacker.createIdentifierEvent(GameEventIdentifiers.PhaseChangeEvent, { toPlayer, to, fromPlayer: toPlayer });
const damageEvent = (fromId, toId) =>
  EventPacker.createIdentifierEvent(GameEventIdentifiers.DamageEvent, {
    fromId,
    toId,
    damage: 1,
    cardIds: [slashCard.Id],
  });
const aimEvent = (fromId, toId, byCardId) =>
  EventPacker.createIdentifierEvent(GameEventIdentifiers.AimEvent, {
    fromId,
    toId,
    byCardId,
    isFirstTarget: true,
    allTargets: [[toId]],
  });
const events = [
  undefined,
  phaseEvent('ai', 1),
  phaseEvent('ai', 3),
  phaseEvent('ai', 4),
  phaseEvent('ai', 5),
  phaseEvent('friend', 4),
  phaseChangeEvent('ai', 1),
  phaseChangeEvent('ai', 2),
  phaseChangeEvent('ai', 3),
  phaseChangeEvent('ai', 4),
  damageEvent('enemy', 'ai'),
  damageEvent('ai', 'enemy'),
  aimEvent('ai', 'enemy', slashCard.Id),
  aimEvent('enemy', 'ai', slashCard.Id),
  aimEvent('ai', 'ai', slashCard.Id),
  EventPacker.createIdentifierEvent(GameEventIdentifiers.CardUseEvent, {
    fromId: 'ai',
    cardId: slashCard.Id,
    targetGroup: [['enemy']],
  }),
  EventPacker.createIdentifierEvent(GameEventIdentifiers.CardUseEvent, {
    fromId: 'ai',
    cardId: blackTrickCard.Id,
    targetGroup: [['enemy']],
  }),
  EventPacker.createIdentifierEvent(GameEventIdentifiers.CardResponseEvent, {
    fromId: 'ai',
    cardId: jinkCard.Id,
    responseToEvent: EventPacker.createIdentifierEvent(GameEventIdentifiers.CardEffectEvent, {
      fromId: 'enemy',
      toIds: ['ai'],
      cardId: slashCard.Id,
    }),
  }),
];
for (const name of CHARACTER_AI_SKILLS) {
  const skill = byName(name);
  if (!skill) {
    continue;
  }
  const trigger = skill.tryToCallAiTrigger();
  if (!trigger) {
    continue;
  }
  try {
    if (skill instanceof ActiveSkill) {
      trigger.skillTrigger(room, ai, skill, undefined);
    } else if (skill instanceof TriggerSkill) {
      for (const event of events) {
        trigger.skillTrigger(room, ai, skill, event);
      }
    }
  } catch (e) {
    failures.push(`${name} threw: ${e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e)}`);
  }
}

// Decision-level regression checks for previously weak AIs.
(function decisions() {
  const verify = (name, callback) => {
    const skill = byName(name);
    const trigger = skill && skill.tryToCallAiTrigger();
    if (!trigger) {
      failures.push(`missing trigger for ${name}`);
      return;
    }
    try {
      callback(trigger, skill);
    } catch (e) {
      failures.push(`${name} decision threw: ${e && e.stack ? e.stack.split('\n')[0] : String(e)}`);
    }
  };

  // guzheng: only take over enemy discards when there is more than one card to gain.
  verify('guzheng', (trigger, skill) => {
    state.analyticsDrop.enemy = [
      { infos: [{ movingCards: [{ card: slashCard.Id, fromArea: PlayerCardsArea.HandArea }] }] },
    ];
    assert(
      !trigger.skillTrigger(room, ai, skill, phaseEvent('enemy', 4)),
      'guzheng should skip enemy single-card discard',
    );
    state.analyticsDrop.enemy = [
      {
        infos: [
          {
            movingCards: [
              { card: slashCard.Id, fromArea: PlayerCardsArea.HandArea },
              { card: jinkCard.Id, fromArea: PlayerCardsArea.HandArea },
            ],
          },
        ],
      },
    ];
    assert(
      !!trigger.skillTrigger(room, ai, skill, phaseEvent('enemy', 4)),
      'guzheng should trigger on enemy multi-card discard',
    );
  });

  // zhiji: recover when low, otherwise draw.
  verify('zhiji', (trigger, skill) => {
    const originalHp = ai.Hp;
    ai.Hp = 2;
    const low = trigger.onAskForChoosingOptionsEvent(
      { toId: 'ai', options: ['zhiji:drawcards', 'zhiji:recover'], conversation: '' },
      room,
    );
    assert(low && low.selectedOption === 'zhiji:recover', 'zhiji should recover at low hp');
    ai.Hp = 4;
    const high = trigger.onAskForChoosingOptionsEvent(
      { toId: 'ai', options: ['zhiji:drawcards', 'zhiji:recover'], conversation: '' },
      room,
    );
    assert(high && high.selectedOption === 'zhiji:drawcards', 'zhiji should draw at high hp');
    ai.Hp = originalHp;
  });

  // luoying: take all club cards rather than a single card.
  verify('luoying', (trigger, skill) => {
    const response = trigger.onAskForChoosingCardWithConditionsEvent(
      { toId: 'ai', cardIds: [slashCard.Id, jinkCard.Id], amount: [1, 2] },
      room,
    );
    assert(
      response && response.selectedCards && response.selectedCards.length === 2,
      'luoying should take all club cards',
    );
  });

  // chongzhen: don't prey friendly targets.
  verify('chongzhen', (trigger, skill) => {
    const friendlyEvent = EventPacker.createIdentifierEvent(GameEventIdentifiers.CardUseEvent, {
      fromId: 'ai',
      cardId: slashCard.Id,
      targetGroup: [['friend']],
    });
    assert(!trigger.skillTrigger(room, ai, skill, friendlyEvent), 'chongzhen should skip friendly target');
    const enemyEvent = EventPacker.createIdentifierEvent(GameEventIdentifiers.CardUseEvent, {
      fromId: 'ai',
      cardId: slashCard.Id,
      targetGroup: [['enemy']],
    });
    assert(!!trigger.skillTrigger(room, ai, skill, enemyEvent), 'chongzhen should invoke on enemy target');
  });

  // qingxi: only against enemies.
  verify('qingxi', (trigger, skill) => {
    assert(!!trigger.skillTrigger(room, ai, skill, { toId: 'enemy' }), 'qingxi should invoke against enemy');
    assert(!trigger.skillTrigger(room, ai, skill, { toId: 'friend' }), 'qingxi should skip friendly target');
  });

  // dimeng: only exchange when a friend has fewer cards than an enemy.
  verify('dimeng', (trigger, skill) => {
    const friendHand = friend.getCardIds(PlayerCardsArea.HandArea);
    const enemyHand = enemy.getCardIds(PlayerCardsArea.HandArea);
    const savedFriend = friendHand.slice();
    const savedEnemy = enemyHand.slice();
    friendHand.length = 0;
    enemyHand.length = 0;
    friendHand.push(slashCard.Id, slashCard.Id, slashCard.Id);
    enemyHand.push(jinkCard.Id);
    assert(!trigger.skillTrigger(room, ai, skill), 'dimeng should skip when friend has more cards than enemy');
    friendHand.length = 0;
    enemyHand.length = 0;
    friendHand.push(slashCard.Id);
    enemyHand.push(jinkCard.Id, jinkCard.Id, jinkCard.Id);
    const response = trigger.skillTrigger(room, ai, skill);
    assert(
      response && response.toIds && response.toIds.length === 2,
      'dimeng should exchange when friend has fewer cards',
    );
    friendHand.length = 0;
    friendHand.push.apply(friendHand, savedFriend);
    enemyHand.length = 0;
    enemyHand.push.apply(enemyHand, savedEnemy);
  });

  // mingce: never give away cards from the equipment area.
  verify('mingce', (trigger, skill) => {
    const response = trigger.skillTrigger(room, ai, skill);
    assert(
      response &&
        response.cardIds &&
        response.cardIds.length === 1 &&
        !ai.getCardIds(PlayerCardsArea.EquipArea).includes(response.cardIds[0]),
      'mingce should give a hand card instead of an equipped card',
    );
  });

  // mou_keji: spend a cheap card first, then lose hp to reach 3 armor.
  verify('mou_keji', (trigger, skill) => {
    const originalHp = ai.Hp;
    ai.Hp = 4;
    delete state.flags['ai:mou_keji'];
    const first = trigger.skillTrigger(room, ai, skill);
    assert(first && first.cardIds && first.cardIds.length === 1, 'mou_keji should discard a cheap card first');
    state.flags['ai:mou_keji'] = [0];
    const second = trigger.skillTrigger(room, ai, skill);
    assert(second && !second.cardIds, 'mou_keji should lose hp as the second action');
    delete state.flags['ai:mou_keji'];
    ai.Hp = originalHp;
  });

  // yinghun: skip when only 1 hp is lost, otherwise strip enemies with enough hand cards.
  verify('yinghun', (trigger, skill) => {
    const originalHp = ai.Hp;
    ai.Hp = 3;
    assert(!trigger.skillTrigger(room, ai, skill, phaseEvent('ai', 1)), 'yinghun should skip when lost hp is 1');
    ai.Hp = 2;
    const response = trigger.skillTrigger(room, ai, skill, phaseEvent('ai', 1));
    assert(
      response && response.toIds && response.toIds.length === 1,
      'yinghun should invoke when lost hp is at least 2',
    );
    ai.Hp = originalHp;
  });

  // bingzheng: don't give a card back to an enemy target.
  verify('bingzheng', (trigger, skill) => {
    enemy.getCardIds(PlayerCardsArea.HandArea).length = 0;
    for (let i = 0; i < 4; i++) {
      enemy.getCardIds(PlayerCardsArea.HandArea).push(jinkCard.Id);
    }
    enemy.Hp = 3;
    const response = trigger.skillTrigger(room, ai, skill, phaseEvent('ai', 5));
    assert(response && response.toIds && response.toIds.length === 1, 'bingzheng should pick a target');
    if (response && response.toIds && response.toIds[0] === 'enemy') {
      const cardResponse = trigger.onAskForCardEvent(
        { toId: 'ai', cardAmount: 1, triggeredBySkills: ['bingzheng'] },
        room,
      );
      assert(
        cardResponse && cardResponse.selectedCards && cardResponse.selectedCards.length === 0,
        'bingzheng should not return a card to an enemy',
      );
    }
  });

  // xianzhou: prefer a friend that can hit an enemy.
  verify('xianzhou', (trigger, skill) => {
    const response = trigger.skillTrigger(room, ai, skill);
    assert(response && response.toIds && response.toIds.length === 1, 'xianzhou should pick a friendly target');
  });

  // Decision checks for the second batch of character AIs.
  // fenli: only skip the discard phase; never skip draw or play phases.
  verify('fenli', (trigger, skill) => {
    assert(
      !trigger.skillTrigger(room, ai, skill, phaseChangeEvent('ai', PlayerPhase.DrawCardStage)),
      'fenli should not skip draw phase',
    );
    assert(
      !trigger.skillTrigger(room, ai, skill, phaseChangeEvent('ai', PlayerPhase.PlayCardStage)),
      'fenli should not skip play phase',
    );
    assert(
      !!trigger.skillTrigger(room, ai, skill, phaseChangeEvent('ai', PlayerPhase.DropCardStage)),
      'fenli should skip discard phase when offered',
    );
  });

  // bihuo: only offer the limited skill to friendly or self recovery.
  verify('bihuo', (trigger, skill) => {
    const friendlyDying = EventPacker.createIdentifierEvent(GameEventIdentifiers.PlayerDyingEvent, {
      dying: 'friend',
    });
    const enemyDying = EventPacker.createIdentifierEvent(GameEventIdentifiers.PlayerDyingEvent, {
      dying: 'enemy',
    });
    assert(!!trigger.skillTrigger(room, ai, skill, friendlyDying), 'bihuo should trigger for a dying friend');
    assert(!trigger.skillTrigger(room, ai, skill, enemyDying), 'bihuo should not trigger for a dying enemy');
  });

  // jiuyuan: only redirect the peach while healthy enough to spare it.
  verify('jiuyuan', (trigger, skill) => {
    const originalHp = ai.Hp;
    ai.Hp = 4;
    const healthy = trigger.onAskForChoosingOptionsEvent({ toId: 'ai', options: ['yes', 'no'] }, room);
    assert(healthy && healthy.selectedOption === 'yes', 'jiuyuan should accept while healthy');
    ai.Hp = 1;
    const dying = trigger.onAskForChoosingOptionsEvent({ toId: 'ai', options: ['yes', 'no'] }, room);
    assert(dying && dying.selectedOption === 'no', 'jiuyuan should decline at 1 hp');
    ai.Hp = originalHp;
  });

  // guixin: only turn over when already face-down or when low on cards/hp.
  verify('guixin', (trigger, skill) => {
    const originalHp = ai.Hp;
    ai.Hp = 4;
    assert(!trigger.skillTrigger(room, ai, skill, damageEvent('enemy', 'ai')), 'guixin should skip while healthy');
    ai.Hp = 2;
    assert(!!trigger.skillTrigger(room, ai, skill, damageEvent('enemy', 'ai')), 'guixin should invoke when low hp');
    ai.Hp = originalHp;
  });

  // duorui: abort an empty/low-value equipment section and steal a preferred skill.
  verify('duorui', (trigger, skill) => {
    const originalEquips = ai.getCardIds(PlayerCardsArea.EquipArea).slice();
    ai.getCardIds(PlayerCardsArea.EquipArea).length = 0;
    const section = trigger.onAskForChoosingOptionsEvent(
      { toId: 'ai', options: ['weapon section', 'shield section', 'precious'] },
      room,
    );
    assert(section && section.selectedOption === 'precious', 'duorui should abort the lowest-impact empty section');
    ai.getCardIds(PlayerCardsArea.EquipArea).push.apply(ai.getCardIds(PlayerCardsArea.EquipArea), originalEquips);
    const fakeSkill = trigger.onAskForChoosingOptionsEvent(
      { toId: 'ai', options: ['dummy_skill', 'zhiheng', 'longdan'] },
      room,
    );
    assert(fakeSkill && fakeSkill.selectedOption === 'zhiheng', 'duorui should steal a high-value skill');
  });

  // huashen: select at most the requested characters and prefer strong/display options.
  verify('huashen', (trigger, skill) => {
    const chosen = trigger.onAskForChoosingCharacterEvent({ toId: 'ai', amount: 2, characterIds: [1, 2, 3] }, room);
    assert(
      chosen && chosen.chosenCharacterIds && chosen.chosenCharacterIds.length === 2,
      'huashen should respect the requested character count',
    );
    const option = trigger.onAskForChoosingOptionsEvent({ toId: 'ai', options: ['option-two', 'option-one'] }, room);
    assert(option && option.selectedOption === 'option-one', 'huashen should switch disguise by default');
    const skillOption = trigger.onAskForChoosingOptionsEvent(
      { toId: 'ai', options: ['dummy_skill', 'luoshen', 'zhiheng'] },
      room,
    );
    assert(skillOption && skillOption.selectedOption === 'zhiheng', 'huashen should prefer strong skills');
  });

  // zongxuan: give tricks to friends and only put a low-value card on top of the draw pile.
  verify('zongxuan', (trigger, skill) => {
    const playerChoice = trigger.onAskForChoosingPlayerEvent(
      { toId: 'ai', players: ['friend', 'enemy'], requiredAmount: 1 },
      room,
    );
    assert(
      playerChoice && playerChoice.selectedPlayers && playerChoice.selectedPlayers[0] === 'friend',
      'zongxuan should give the trick to a friend',
    );
    const place = trigger.onAskForPlaceCardsInDileEvent(
      { toId: 'ai', cardIds: [slashCard.Id, jinkCard.Id, blackTrickCard.Id], top: 3, bottom: 3 },
      room,
    );
    assert(
      place && place.top && place.top.length === 2 && place.bottom && place.bottom.length === 1,
      'zongxuan should keep most cards in drop stack and move one card to draw stack top',
    );
  });

  // shenduan: target enemies with the converted supply shortage.
  verify('shenduan', (trigger, skill) => {
    const choice = trigger.onAskForChoosingPlayerEvent(
      { toId: 'ai', players: ['friend', 'enemy'], requiredAmount: 1 },
      room,
    );
    assert(choice && choice.selectedPlayers && choice.selectedPlayers[0] === 'enemy', 'shenduan should target enemies');
    const cardChoice = handleAskForChoosingCardFallback(
      { toId: 'ai', cardIds: [slashCard.Id, jinkCard.Id], amount: 1, customTitle: 'shenduan: please choose one' },
      room,
    );
    assert(
      cardChoice && cardChoice.selectedCards && cardChoice.selectedCards.length === 1,
      'shenduan should pick one valid card to convert',
    );
  });

  // enyuan: give away the cheapest hand card when asked.
  verify('enyuan', (trigger, skill) => {
    const response = trigger.onAskForCardEvent({ toId: 'ai', cardAmount: 1, triggeredBySkills: ['enyuan'] }, room);
    assert(
      response &&
        response.selectedCards &&
        response.selectedCards.length === 1 &&
        ai.getCardIds(PlayerCardsArea.HandArea).includes(response.selectedCards[0]),
      'enyuan should give a hand card',
    );
  });

  // fenglve: prioritize judge-area cards and cheap cards when losing a pindian.
  verify('fenglve', (trigger, skill) => {
    const response = trigger.onAskForChoosingCardWithConditionsEvent(
      {
        toId: 'friend',
        amount: 2,
        triggeredBySkills: ['fenglve'],
        customCardFields: {
          [PlayerCardsArea.HandArea]: [slashCard.Id],
          [PlayerCardsArea.EquipArea]: [],
          [PlayerCardsArea.JudgeArea]: [blackTrickCard.Id],
        },
      },
      room,
    );
    assert(
      response && response.selectedCards && response.selectedCards.includes(blackTrickCard.Id),
      'fenglve should prefer giving away judge-area cards',
    );
  });

  // bazhan/weimeng: choose options sensibly and take as many hidden hand cards as allowed.
  verify('bazhan', (trigger, skill) => {
    const option = trigger.onAskForChoosingOptionsEvent(
      { toId: 'ai', options: ['cancel', 'bazhan:recover', 'bazhan:resume'] },
      room,
    );
    assert(option && option.selectedOption === 'bazhan:recover', 'bazhan should choose recover when offered');
    const cardsChoice = trigger.onAskForChoosingCardWithConditionsEvent(
      { toId: 'ai', amount: [1, 2], triggeredBySkills: ['bazhan'], customCardFields: { 0: 3 } },
      room,
    );
    assert(
      cardsChoice && cardsChoice.selectedCardsIndex && cardsChoice.selectedCardsIndex.length === 2,
      'bazhan should take up to two cards when possible',
    );
  });

  verify('weimeng', (trigger, skill) => {
    const response = trigger.onAskForChoosingCardWithConditionsEvent(
      { toId: 'ai', amount: [1, 4], triggeredBySkills: ['weimeng'], customCardFields: { 0: 3 } },
      room,
    );
    assert(
      response && response.selectedCardsIndex && response.selectedCardsIndex.length === 3,
      'weimeng should take min(hp, target hand count) cards',
    );
  });

  // jianzhan: pick a higher-hp enemy and a lower-hp enemy when a slash transfer is possible.
  verify('jianzhan', (trigger, skill) => {
    const originalHp = enemy2.Hp;
    enemy.Hp = 4;
    enemy2.Hp = 3;
    const response = trigger.skillTrigger(room, ai, skill);
    assert(
      response && response.toIds && response.toIds.length === 2,
      'jianzhan should choose two targets when a lower-hp enemy is available',
    );
    enemy2.Hp = originalHp;
  });

  // Generic fallback handlers for skills without triggeredBySkills on their choice events.
  (function fallbacks() {
    const dinghan = handleAskForChoosingOptionsFallback(
      {
        toId: 'ai',
        options: ['guohechaiqiao', 'lebusishu', 'shunshouqianyang'],
        conversation: 'dinghan: please choose a dinghan option',
      },
      room,
    );
    assert(dinghan && dinghan.selectedOption === 'guohechaiqiao', 'dinghan should pick a high-threat trick');
    state.flags['ai:dinghan'] = ['guohechaiqiao'];
    const dinghan2 = handleAskForChoosingOptionsFallback(
      {
        toId: 'ai',
        options: ['guohechaiqiao', 'lebusishu', 'shunshouqianyang'],
        conversation: 'dinghan: please choose a dinghan option',
      },
      room,
    );
    assert(dinghan2 && dinghan2.selectedOption !== 'guohechaiqiao', 'dinghan should not re-record a known trick');
    delete state.flags['ai:dinghan'];

    const originalEquips = ai.getCardIds(PlayerCardsArea.EquipArea).slice();
    ai.getCardIds(PlayerCardsArea.EquipArea).length = 0;
    const jueyan = handleAskForChoosingOptionsFallback(
      {
        toId: 'ai',
        options: ['weapon section', 'shield section', 'ride section', 'precious'],
        conversation: 'jueyan: please choose and abort an equip section',
      },
      room,
    );
    assert(jueyan && jueyan.selectedOption === 'shield section', 'jueyan should prefer the shield section reward');
    ai.getCardIds(PlayerCardsArea.EquipArea).push.apply(ai.getCardIds(PlayerCardsArea.EquipArea), originalEquips);

    const pingjian = handleAskForChoosingOptionsFallback(
      {
        toId: 'ai',
        options: ['dummy_skill', 'zhiheng', 'longdan'],
        conversation: 'pingjian: please choose pingjian options',
      },
      room,
    );
    assert(pingjian && pingjian.selectedOption === 'zhiheng', 'pingjian should pick a preferred skill');

    const hongju = handleAskForChoosingCardFallback(
      {
        toId: 'ai',
        amount: 2,
        customTitle: 'hongju: please choose 2 cards to be new Rong',
        customCardFields: { zhengrong: [slashCard.Id, jinkCard.Id], 0: [blackTrickCard.Id] },
      },
      room,
    );
    assert(hongju && hongju.selectedCards && hongju.selectedCards.length === 2, 'hongju should pick two cards');

    const zongxuan = handleAskForChoosingCardFallback(
      { toId: 'ai', cardIds: [slashCard.Id, blackTrickCard.Id], amount: 1, customTitle: 'zongxuan: choose one' },
      room,
    );
    assert(zongxuan && zongxuan.selectedCards && zongxuan.selectedCards.length === 1, 'zongxuan should pick a trick');

    const zenhui = handleAskForChoosingCardAvailableTargetEvent(
      { user: 'ai', cardId: slashCard.Id, exclude: ['enemy'], conversation: 'zenhui: choose a target' },
      room,
    );
    assert(
      zenhui && zenhui.selectedPlayers && zenhui.selectedPlayers[0] === 'enemy2',
      'zenhui should add another enemy target',
    );
  })();
})();

if (failures.length > 0) {
  console.error('Character AI smoke test failed with ' + failures.length + ' failure(s):');
  for (const message of failures) {
    console.error(' - ' + message);
  }
  process.exit(1);
}
console.log('Character AI smoke test passed: ' + CHARACTER_AI_SKILLS.length + ' skills verified with 0 errors.');
