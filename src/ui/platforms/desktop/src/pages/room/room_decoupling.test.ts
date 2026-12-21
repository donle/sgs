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
    expect(fallback).not.toEqual({ x: 320, y: 240 });
    expect(typeof fallback.x).toBe('number');
    expect(typeof fallback.y).toBe('number');
  });

  test('AnimationPosition invalidates DOM coordinate cache on resize, invalidation and unregister', () => {
    const pos = new AnimationPosition();
    const element = {
      clientWidth: 100,
      clientHeight: 80,
      getBoundingClientRect: jest.fn(() => ({ left: 10, top: 20, width: 100, height: 80 } as DOMRect)),
    };
    const getElementById = jest.spyOn(document, 'getElementById').mockReturnValue(element as any);

    expect(pos.getPosition('p1')).toEqual({ x: 60, y: 60 });

    element.getBoundingClientRect.mockReturnValue({ left: 110, top: 220, width: 100, height: 80 } as DOMRect);
    expect(pos.getPosition('p1')).toEqual({ x: 60, y: 60 });

    window.dispatchEvent(new Event('resize'));
    expect(pos.getPosition('p1')).toEqual({ x: 160, y: 260 });

    element.getBoundingClientRect.mockReturnValue({ left: 210, top: 320, width: 100, height: 80 } as DOMRect);
    expect(pos.getPosition('p1')).toEqual({ x: 160, y: 260 });

    pos.invalidateCache();
    expect(pos.getPosition('p1')).toEqual({ x: 260, y: 360 });

    element.getBoundingClientRect.mockReturnValue({ left: 310, top: 420, width: 100, height: 80 } as DOMRect);
    expect(pos.getPosition('p1')).toEqual({ x: 260, y: 360 });

    pos.unregisterPosition('p1');
    expect(pos.getPosition('p1')).toEqual({ x: 360, y: 460 });

    getElementById.mockRestore();
  });

  test('AnimationPosition expires DOM coordinate cache after an animation frame', () => {
    let frameCallback: FrameRequestCallback | undefined;
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    window.requestAnimationFrame = jest.fn(callback => {
      frameCallback = callback;
      return 1;
    });

    const pos = new AnimationPosition();
    const element = {
      clientWidth: 100,
      clientHeight: 80,
      getBoundingClientRect: jest.fn(() => ({ left: 10, top: 20, width: 100, height: 80 } as DOMRect)),
    };
    const getElementById = jest.spyOn(document, 'getElementById').mockReturnValue(element as any);

    expect(pos.getPosition('p1')).toEqual({ x: 60, y: 60 });
    element.getBoundingClientRect.mockReturnValue({ left: 110, top: 220, width: 100, height: 80 } as DOMRect);
    expect(pos.getPosition('p1')).toEqual({ x: 60, y: 60 });

    expect(frameCallback).toBeDefined();
    frameCallback?.(0);
    expect(pos.getPosition('p1')).toEqual({ x: 160, y: 260 });

    getElementById.mockRestore();
    window.requestAnimationFrame = originalRequestAnimationFrame;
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
