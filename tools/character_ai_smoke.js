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
const { EventPacker } = require('core/event/event_packer');
const { GameEventIdentifiers } = require('core/event/event');
const cards = require('core/game/package_loader/loader.cards').CardLoader.getInstance().getAllCards();

const CHARACTER_AI_SKILLS = [
  'fanjian', 'gongxin', 'guose', 'jianyan', 'jieyin', 'jijie', 'lijian', 'qingnang', 'rende', 'yijue',
  'qiangxi', 'quhu', 'tianyi', 'dimeng', 'luanwu', 'zhijian', 'yeyan', 'wuqian', 'yingba', 'ganlu',
  'mingce', 'sanyao', 'xianzhen', 'anxu', 'gongqi', 'jiefan', 'paiyi', 'fencheng', 'junxing', 'mieji',
  'qiaoshuo', 'shenxing', 'xianzhou', 'anguo', 'huaiyi', 'mingjian', 'wurong', 'fenxun', 'juesi', 'lihun',
  'quji', 'shoufu', 'xuehen', 'cuijian', 'kuangfu', 'liushi', 'daoshu', 'zhafu', 'mou_keji', 'mou_zhiheng',
  'biyue', 'fankui', 'ganglie', 'guanxing', 'jizhi', 'lianying', 'liuli', 'luoshen', 'qiaomeng', 'tuxi',
  'leiji', 'piaoling', 'shebian', 'jianchu', 'jieming', 'fangzhu', 'haoshi', 'yinghun', 'fangquan', 'qiaobian',
  'guzheng', 'sishu', 'zhiji', 'jujian', 'luoying', 'pojun', 'xuanhuo', 'zhiman', 'chunlao', 'qianxi',
  'quanji', 'zhiyu', 'zishou', 'chengxiang', 'duodao', 'longyin', 'qiuyuan', 'bingyi', 'jiaojin', 'qieting',
  'yonglve', 'huituo', 'qingxi', 'shifei', 'yaoming', 'bingzheng', 'chongzhen', 'danlao', 'hongyuan', 'jijun',
];

const cardNames = [
  'slash', 'jink', 'peach', 'guohechaiqiao', 'wuzhongshengyou', 'duel', 'lebusishu', 'nanmanruqing',
  'baguazhen', 'zhuque', 'shunshouqianyang', 'fire_attack', 'alcohol', 'tiesuolianhuan',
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
  const characters = CharacterLoader.getInstance().getAllCharacters().filter(c => c != null);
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
    get CurrentPlayer() { return state.currentPlayer; },
    set CurrentPlayer(value) { state.currentPlayer = value; },
    get CurrentPhasePlayer() { return state.currentPhasePlayer; },
    set CurrentPhasePlayer(value) { state.currentPhasePlayer = value; },
    get CurrentPhasePlayerPhase() { return state.currentPhase; },
    getPlayerById(id) {
      const player = players.find(p => p.Id === id);
      if (!player) throw new Error('Unknown player ' + id);
      return player;
    },
    getOtherPlayers(id) { return players.filter(p => p.Id !== id); },
    getAlivePlayersFrom() { return players.slice(); },
    getAlivePlayers() { return players.slice(); },
    getOtherPlayersFrom(id) { return players.filter(p => p.Id !== id); },
    getAllPlayersFrom() { return players.slice(); },
    canDropCard() { return true; },
    canAttack() { return true; },
    canUseCardTo() { return true; },
    canPlaceCardTo() { return true; },
    withinAttackDistance() { return true; },
    distanceBetween() { return 1; },
    canPindian() { return true; },
    isCardOnProcessing() { return false; },
    isCardInDropStack() { return false; },
    getFlag(id, name) { return state.flags[id + ':' + name]; },
    setFlag(id, name, value) { state.flags[id + ':' + name] = value; },
    removeFlag(id, name) { delete state.flags[id + ':' + name]; },
    getMark(id, mark) {
      const m = state.marks[id];
      return m && m[mark] !== undefined ? m[mark] : mark === 10 ? 4 : 0;
    },
    addMark() {},
    removeMark() {},
    addInvisibleMark() {},
    getInvisibleMark() { return 0; },
    removeInvisibleMark() {},
    getRoomInfo() { return { gameMode: GameMode.Standard }; },
    CommonRules: {
      canUseCard() { return true; },
      canUseCardTo() { return true; },
      getCardUsableTimes() { return 1; },
      getCardAdditionalNumberOfTargets() { return 0; },
      getPlayerCommonRules() { return {}; },
      getBaseHoldCardNumber() { return 4; },
      addAdditionalHoldCardNumber() {},
      addCardUsableTimes() {},
    },
    Analytics: {
      getDamageRecord() { return []; },
      getRecordEvents() { return []; },
      getCardDropRecord(id) { return state.analyticsDrop[id] || []; },
      getCardLostRecord() { return []; },
      getCardUseRecord() { return []; },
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
    doAskForCommonly() { return Promise.resolve({}); },
    notify() {},
    doNotify() {},
    broadcast() {},
    putCards() {},
    getCards() { return []; },
    findCardsByMatcherFrom() { return []; },
    canUseCard() { return true; },
    sortPlayersByPosition() {},
    endPhase() {},
    skip() {},
    changeArmor() {},
    refreshPlayerOnceSkill() {},
    syncGameCommonRules(fn) { try { typeof fn === 'function' && fn({}); } catch (e) {} },
  };
  return { room, players, ai, friend, enemy, enemy2, state };
}
function peachCard() { return findCard('peach') || slashCard; }

const world = makeWorld();
const { room, ai, friend, enemy, enemy2, state } = world;
const skillLoader = SkillLoader.getInstance();
const allSkills = skillLoader.getAllSkills();
const byName = name => allSkills.find(s => s.Name === name);

const failures = [];
const assert = (condition, message) => {
  if (!condition) failures.push(message);
};

assert(CHARACTER_AI_SKILLS.length === 100, 'expected 100 character AI skills');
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
  EventPacker.createIdentifierEvent(GameEventIdentifiers.DamageEvent, { fromId, toId, damage: 1, cardIds: [slashCard.Id] });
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
  if (!skill) continue;
  const trigger = skill.tryToCallAiTrigger();
  if (!trigger) continue;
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
    state.analyticsDrop.enemy = [{ infos: [{ movingCards: [{ card: slashCard.Id, fromArea: PlayerCardsArea.HandArea }] }] }];
    assert(!trigger.skillTrigger(room, ai, skill, phaseEvent('enemy', 4)), 'guzheng should skip enemy single-card discard');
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
    assert(!!trigger.skillTrigger(room, ai, skill, phaseEvent('enemy', 4)), 'guzheng should trigger on enemy multi-card discard');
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
    assert(response && response.selectedCards && response.selectedCards.length === 2, 'luoying should take all club cards');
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
    assert(response && response.toIds && response.toIds.length === 2, 'dimeng should exchange when friend has fewer cards');
    friendHand.length = 0;
    friendHand.push.apply(friendHand, savedFriend);
    enemyHand.length = 0;
    enemyHand.push.apply(enemyHand, savedEnemy);
  });

  // mingce: never give away cards from the equipment area.
  verify('mingce', (trigger, skill) => {
    const response = trigger.skillTrigger(room, ai, skill);
    assert(
      response && response.cardIds && response.cardIds.length === 1 && !ai.getCardIds(PlayerCardsArea.EquipArea).includes(response.cardIds[0]),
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
    assert(response && response.toIds && response.toIds.length === 1, 'yinghun should invoke when lost hp is at least 2');
    ai.Hp = originalHp;
  });

  // bingzheng: don't give a card back to an enemy target.
  verify('bingzheng', (trigger, skill) => {
    enemy.getCardIds(PlayerCardsArea.HandArea).length = 0;
    for (let i = 0; i < 4; i++) enemy.getCardIds(PlayerCardsArea.HandArea).push(jinkCard.Id);
    enemy.Hp = 3;
    const response = trigger.skillTrigger(room, ai, skill, phaseEvent('ai', 5));
    assert(response && response.toIds && response.toIds.length === 1, 'bingzheng should pick a target');
    if (response && response.toIds && response.toIds[0] === 'enemy') {
      const cardResponse = trigger.onAskForCardEvent(
        { toId: 'ai', cardAmount: 1, triggeredBySkills: ['bingzheng'] },
        room,
      );
      assert(cardResponse && cardResponse.selectedCards && cardResponse.selectedCards.length === 0, 'bingzheng should not return a card to an enemy');
    }
  });

  // xianzhou: prefer a friend that can hit an enemy.
  verify('xianzhou', (trigger, skill) => {
    const response = trigger.skillTrigger(room, ai, skill);
    assert(response && response.toIds && response.toIds.length === 1, 'xianzhou should pick a friendly target');
  });
})();

if (failures.length > 0) {
  console.error('Character AI smoke test failed with ' + failures.length + ' failure(s):');
  for (const message of failures) {
    console.error(' - ' + message);
  }
  process.exit(1);
}
console.log('Character AI smoke test passed: ' + CHARACTER_AI_SKILLS.length + ' skills verified with 0 errors.');
