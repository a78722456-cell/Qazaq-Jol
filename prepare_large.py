"""Build the optional CUDA graph from the pinned 600M INT8 export, offline.

Convert only quantized Conv and MatMul to FP16. Other calculations stay
in the original precision. This does not recover the original FP32 weights.
"""
from pathlib import Path
import tempfile

import numpy as np

from giga import ROOT, verify


def build(source, output):
    import onnx
    from onnx import numpy_helper

    verify(source)
    model = onnx.load(source)
    graph = model.graph
    tensors = {x.name: x for x in graph.initializer}
    scales, converted = set(), set()
    with (output / "half.bin").open("wb") as data:
        for node in graph.node:
            if node.op_type == "DynamicQuantizeLinear":
                node.op_type = "Cast"
                del node.output[1:]
                node.attribute.append(onnx.helper.make_attribute("to", onnx.TensorProto.FLOAT16))
            elif node.op_type in ("ConvInteger", "MatMulInteger"):
                name = node.input[1]
                weight = tensors[name]
                zero = numpy_helper.to_array(tensors[node.input[3]]).item()
                scale = numpy_helper.to_array(tensors[name.removesuffix("_quantized") + "_scale"]).item()
                fp32 = numpy_helper.to_array(weight).astype(np.float32)
                raw = ((fp32 - zero) * scale).astype("<f2")
                node.op_type = node.op_type.removesuffix("Integer")
                del node.input[2:]
                weight.data_type = onnx.TensorProto.FLOAT16
                onnx.external_data_helper.set_external_data(
                    weight, "half.bin", offset=data.tell(), length=raw.nbytes)
                weight.ClearField("raw_data")
                raw.tofile(data)
                converted.add(name)
            elif node.op_type == "Mul" and node.input[1] in tensors and node.input[1].endswith("_scale"):
                scales.add(node.output[0])

    if len(scales) != 267 or len(converted) != 267:
        raise ValueError("Unexpected quantization layout")
    # Keep each output Cast to restore FP32 before its bias or residual.
    for i in reversed(range(len(graph.node))):
        node = graph.node[i]
        if node.output[0] in scales:
            del graph.node[i]
        elif any(x in scales for x in node.input):
            if node.op_type != "Mul":
                raise ValueError("Unexpected scale use")
            other, = [x for x in node.input if x not in scales]
            node.op_type = "Identity"
            del node.input[:]
            node.input.append(other)
    used = {x for node in graph.node for x in node.input}
    for i in reversed(range(len(graph.initializer))):
        if graph.initializer[i].name not in used:
            del graph.initializer[i]
    del graph.value_info[:]
    path = output / "half.onnx"
    path.write_bytes(model.SerializeToString())
    onnx.checker.check_model(str(path))


def prepare():
    folder = ROOT / "large"
    source = folder / "model.int8.onnx"
    if not source.is_file():
        raise FileNotFoundError("Install GigaAM Large INT8 with speech.py first")
    # Never overwrite the working pair until both files match their known hashes.
    with tempfile.TemporaryDirectory(dir=folder) as stage:
        output = Path(stage) / "large"
        output.mkdir()
        build(source, output)
        for name in ("half.bin", "half.onnx"):
            verify(output / name)
        for name in ("half.bin", "half.onnx"):
            (output / name).replace(folder / name)


if __name__ == "__main__":
    prepare()
    print("GigaAM Large CUDA files verified")

