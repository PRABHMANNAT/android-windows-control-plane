using System;
using System.Runtime.InteropServices;

// A windowless, single-action shortcut so clicks go to the window under the pointer.
internal static class MouseClick
{
    [Flags]
    private enum Button : uint
    {
        LeftDown = 0x02, LeftUp = 0x04,
        RightDown = 0x08, RightUp = 0x10,
        MiddleDown = 0x20, MiddleUp = 0x40
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MouseInput
    {
        public int X, Y;
        public uint Data;
        public Button Flags;
        public uint Time;
        public UIntPtr ExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Input
    {
        public uint Type;
        public MouseInput Mouse;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint count, Input[] inputs, int size);

    private static int Main(string[] args)
    {
        if (args.Length != 1) return 2;
        Button[] events;
        switch (args[0])
        {
            case "left":
                events = new[] { Button.LeftDown, Button.LeftUp };
                break;
            case "right":
                events = new[] { Button.RightDown, Button.RightUp };
                break;
            case "double":
                events = new[] { Button.LeftDown, Button.LeftUp, Button.LeftDown, Button.LeftUp };
                break;
            case "middle":
                events = new[] { Button.MiddleDown, Button.MiddleUp };
                break;
            default:
                return 2;
        }

        var inputs = new Input[events.Length];
        for (int i = 0; i < inputs.Length; i++)
            inputs[i].Mouse.Flags = events[i];
        uint sent = SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(Input)));
        return sent == inputs.Length ? 0 : 1;
    }
}
