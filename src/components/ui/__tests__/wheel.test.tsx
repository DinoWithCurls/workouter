import { fireEvent, renderWithProviders, screen } from '@/test/render';

import { DRAG_SLOP, DRAG_STEP, Wheel, type WheelDirection } from '../wheel';

const setup = (direction: WheelDirection, reduceMotion: boolean) =>
  renderWithProviders(
    <Wheel label="Weight" value="40" unit="kg" above="42.5" below="37.5" onUp={() => {}} onDown={() => {}} direction={direction} reduceMotion={reduceMotion} />,
  );

type Entering = () => { initialValues: { transform: { translateY: number }[] } };

/** The `entering` animation on the big value (the host Text carries the prop); undefined when nothing slides. */
const entering = (): Entering | undefined => screen.getByText('40').props.entering;

/** Which way the new value starts from: the worklet's own first frame. */
const startsAt = (enter: Entering | undefined) => {
  expect(typeof enter).toBe('function');
  return enter!().initialValues.transform[0].translateY;
};

describe('Wheel', () => {
  it('the new value slides in from above after a step up', async () => {
    await setup('up', false);
    expect(startsAt(entering())).toBeLessThan(0);
  });

  it('the new value slides in from below after a step down', async () => {
    await setup('down', false);
    expect(startsAt(entering())).toBeGreaterThan(0);
  });

  it('nothing slides when the value did not move', async () => {
    await setup(null, false);
    expect(entering()).toBeUndefined();
  });

  it('nothing slides when the phone asks for reduced motion', async () => {
    await setup('up', true);
    expect(entering()).toBeUndefined();
  });
});

describe('Wheel drag', () => {
  const at = (pageY: number) => ({ nativeEvent: { pageY } });

  /** A wheel whose callbacks are spies, and a finger that lands at y = 100 and moves. */
  async function finger() {
    const onUp = jest.fn();
    const onDown = jest.fn();
    await renderWithProviders(
      <Wheel label="Reps" value="10" unit="reps" above="11" below="9" onUp={onUp} onDown={onDown} direction={null} reduceMotion />,
    );
    const wheel = screen.getByRole('adjustable', { name: 'Reps' });
    expect(wheel.props.onStartShouldSetResponderCapture(at(100))).toBe(false);
    return {
      onUp,
      onDown,
      wheel,
      takes: (y: number) => wheel.props.onMoveShouldSetResponderCapture(at(y)) as boolean,
      moveTo: (y: number) => fireEvent(wheel, 'responderMove', at(y)),
    };
  }

  it('steps up once per step dragged down, pulling the value above into the middle', async () => {
    const f = await finger();
    expect(f.takes(100 + DRAG_SLOP + 1)).toBe(true);
    await f.moveTo(100 + DRAG_STEP * 3 + 2);
    expect(f.onUp).toHaveBeenCalledTimes(3);
    expect(f.onDown).not.toHaveBeenCalled();
  });

  it('steps down once per step dragged up', async () => {
    const f = await finger();
    await f.moveTo(100 - DRAG_STEP * 2 - 2);
    expect(f.onDown).toHaveBeenCalledTimes(2);
    expect(f.onUp).not.toHaveBeenCalled();
  });

  it('does not step before a full step, and steps back when the finger turns back', async () => {
    const f = await finger();
    await f.moveTo(100 + DRAG_STEP - 1);
    expect(f.onUp).not.toHaveBeenCalled();
    await f.moveTo(100 + DRAG_STEP * 2);
    expect(f.onUp).toHaveBeenCalledTimes(2);
    await f.moveTo(100);
    expect(f.onDown).toHaveBeenCalledTimes(2);
  });

  it('leaves a touch that barely moves to the tap on ▲ or ▼', async () => {
    const f = await finger();
    expect(f.takes(100 + DRAG_SLOP)).toBe(false);
    expect(f.takes(100 - DRAG_SLOP)).toBe(false);
  });

  it('keeps the drag once it has it', async () => {
    const f = await finger();
    expect(f.wheel.props.onResponderTerminationRequest()).toBe(false);
  });

  it('still steps on a tap of ▲ and ▼', async () => {
    const f = await finger();
    await fireEvent.press(screen.getByLabelText('Reps up to 11', { includeHiddenElements: true }));
    await fireEvent.press(screen.getByLabelText('Reps down to 9', { includeHiddenElements: true }));
    expect(f.onUp).toHaveBeenCalledTimes(1);
    expect(f.onDown).toHaveBeenCalledTimes(1);
  });

  it('calls the newest callbacks when the wheel redraws mid-drag', async () => {
    const first = jest.fn();
    const second = jest.fn();
    const wheel = (onUp: () => void) => (
      <Wheel label="Reps" value="10" unit="reps" above="11" below="9" onUp={onUp} onDown={() => {}} direction={null} reduceMotion />
    );
    const { rerender } = await renderWithProviders(wheel(first));
    const el = () => screen.getByRole('adjustable', { name: 'Reps' });
    el().props.onStartShouldSetResponderCapture(at(100));
    await rerender(wheel(second));
    await fireEvent(el(), 'responderMove', at(100 + DRAG_STEP));
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });

  it('measures each drag from where that finger landed', async () => {
    const f = await finger();
    await f.moveTo(100 + DRAG_STEP);
    expect(f.onUp).toHaveBeenCalledTimes(1);
    f.wheel.props.onStartShouldSetResponderCapture(at(400));
    await f.moveTo(400 + DRAG_STEP);
    expect(f.onUp).toHaveBeenCalledTimes(2);
  });
});
