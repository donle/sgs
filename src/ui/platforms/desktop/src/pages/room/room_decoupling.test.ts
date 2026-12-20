import { Languages, TranslationPack } from 'core/translations/translation_json_tool';
import { ClientTranslationModule } from 'core/translations/translation_module.client';
import { AnimationPosition } from './animations/position';
import { RoomPresenter } from './room.presenter';
import { RoomDialogType } from './room_dialog_descriptor';

describe('Room UI Logic Decoupling & AnimationPosition', () => {
  test('AnimationPosition supports coordinate registration and safe fallback', () => {
    const pos = new AnimationPosition();
    pos.insertPlayer('p1');
    pos.registerPosition('p1', { x: 320, y: 240 });

    expect(pos.getPosition('p1')).toEqual({ x: 320, y: 240 });

    pos.unregisterPosition('p1');
    const fallback = pos.getPosition('p1');
    expect(typeof fallback.x).toBe('number');
    expect(typeof fallback.y).toBe('number');
  });

  test('ClientTranslationModule emits structured tokens and plain text without JSX dependency', () => {
    const translator = ClientTranslationModule.setup(Languages.ZH_CN, [
      Languages.ZH_CN,
      {
        '{0} used {1}': '{0} 使用了 {1}',
        slash: '杀',
        caocao: '曹操',
        'seat 0': '1号位',
        you: '你',
      },
    ]);

    const raw = TranslationPack.translationJsonPatcher('{0} used {1}', 'caocao', 'slash').toString();
    const tokens = translator.trxTokens(raw);
    expect(tokens.length).toBeGreaterThan(0);
    expect(translator.toPlainText(raw)).toContain('曹操');
    expect(translator.toPlainText(raw)).toContain('杀');
  });

  test('RoomPresenter manages pure-data dialog and conversation descriptors without JSX', () => {
    const presenter = new RoomPresenter({} as any);
    const store = presenter.createStore();

    presenter.openDialog({
      type: RoomDialogType.CardSelector,
      options: [1, 2, 3],
      title: 'select a card',
    });
    expect(store.dialogDescriptor?.type).toBe(RoomDialogType.CardSelector);
    expect(store.selectorDialog).toBeUndefined();

    let called = false;
    presenter.createIncomingConversation({
      translator: {} as any,
      conversation: 'choose option',
      optionsActionHanlder: {
        yes: () => {
          called = true;
        },
      },
    });
    expect(store.conversationDescriptor?.conversation).toBe('choose option');
    expect(store.incomingConversation).toBeUndefined();

    store.conversationDescriptor?.optionsActionHanlder?.yes();
    expect(called).toBe(true);
    expect(store.conversationDescriptor).toBeUndefined();

    presenter.closeDialog();
    expect(store.dialogDescriptor).toBeUndefined();
  });
});
