// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {IERC1155Receiver} from "@openzeppelin/contracts/token/ERC1155/IERC1155Receiver.sol";
import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

// ------------------------------------------------------------------ Seaport 1.6 (struktur persis seperti di Seaport)
enum ItemType { NATIVE, ERC20, ERC721, ERC1155, ERC721_WITH_CRITERIA, ERC1155_WITH_CRITERIA }
enum OrderType { FULL_OPEN, PARTIAL_OPEN, FULL_RESTRICTED, PARTIAL_RESTRICTED, CONTRACT }

struct SpentItem { ItemType itemType; address token; uint256 identifier; uint256 amount; }
struct ReceivedItem { ItemType itemType; address token; uint256 identifier; uint256 amount; address payable recipient; }
struct ZoneParameters {
    bytes32 orderHash;
    address fulfiller;
    address offerer;
    SpentItem[] offer;
    ReceivedItem[] consideration;
    bytes extraData;
    bytes32[] orderHashes;
    uint256 startTime;
    uint256 endTime;
    bytes32 zoneHash;
}
struct OfferItem { ItemType itemType; address token; uint256 identifierOrCriteria; uint256 startAmount; uint256 endAmount; }
struct ConsiderationItem {
    ItemType itemType;
    address token;
    uint256 identifierOrCriteria;
    uint256 startAmount;
    uint256 endAmount;
    address payable recipient;
}
struct OrderComponents {
    address offerer;
    address zone;
    OfferItem[] offer;
    ConsiderationItem[] consideration;
    OrderType orderType;
    uint256 startTime;
    uint256 endTime;
    bytes32 zoneHash;
    uint256 salt;
    bytes32 conduitKey;
    uint256 counter;
}
struct Schema { uint256 id; bytes metadata; }

interface ISeaportBaca {
    function getOrderHash(OrderComponents calldata order) external view returns (bytes32 orderHash);
    function getOrderStatus(bytes32 orderHash)
        external
        view
        returns (bool isValidated, bool isCancelled, uint256 totalFilled, uint256 totalSize);
}

/// @notice Antarmuka zone Seaport 1.6 (dipanggil Seaport untuk pesanan restricted yang memakai kontrak ini sebagai zone).
interface IZoneSeaport is IERC165 {
    function authorizeOrder(ZoneParameters calldata zoneParameters) external returns (bytes4);
    function validateOrder(ZoneParameters calldata zoneParameters) external returns (bytes4);
    function getSeaportMetadata() external view returns (string memory name, Schema[] memory schemas);
}

interface IWETH {
    function deposit() external payable;
    function withdraw(uint256 wad) external;
}

/**
 * @title AxtoKasNFT — „Kas NFT AXTO“
 * @notice Pemilik, 3 Des 2026 (berkas „Dana di distribusikan“ dan jawaban pemilik hari itu): semua hasil penjualan NFT, di
 *  axto.io maupun di toko OpenSea, berakhir di DUA wallet: BuyBack NFT 50 % („Dari wallet ini di ambil dananya jika ada
 *  member yg ingin menjual kembali … wallet ini tidak akan di sentuh“) dan Owner NFT 50 %. „AXTO.IO menerima buyback NFT …
 *  dengan potongan harga 50% … hanya pembeli pertama / pembeli yg tercatat di smart contract yg bisa menjual kembali …
 *  walaupun membelinya di opensea … Tidak termasuk Fee creator 2,5% · Gas di tanggung pembeli“. Jawaban pemilik: „Fee 2,5 %
 *  tetap ke owner“ · kekurangan buyback karena fee OpenSea ditanggung pembeli, „jadiin persen biar pembeli tau berapa yg di
 *  Terima bersih“ · „Buyback tanpa batas waktu“ · „Alquran jadiin listing biasa“ (harga tetap, tanpa tawaran).
 *
 *  Kontrak ini TIDAK BISA DIUBAH: tanpa owner, tanpa admin, tanpa fungsi tarik, tanpa fungsi ganti alamat. Dua wallet akhir,
 *  aturan pembagian, dan rumus jual kembali tertanam permanen sejak deploy.
 *
 *  1. Membagi seketika. Dari uang setiap penjualan, fee kreator 2,5 % harga milik Owner (kecuali yang sudah dibayar langsung
 *     ke Owner atau ke penerima fee kreator lain); sisanya 50 % Owner / 50 % BuyBack (ganjil → BuyBack). Bagian BuyBack
 *     dalam ETH dikirim sebagai WETH (1:1; perlu agar kontrak bisa membayar buyback otomatis dari wallet BuyBack). ETH yang
 *     dikirim langsung (bukan lewat Seaport) dibagi 50/50 di transaksi yang sama; token lain: `bagi(token)`.
 *  2. Pembeli pertama tercatat:
 *     - penjualan axto.io: pesanan Seaport wallet toko memakai kontrak ini sebagai zone (FULL/PARTIAL_RESTRICTED) dan
 *       sebagai penerima pembayaran → Seaport memanggil `validateOrder` sesudah NFT & uang berpindah: pembeli (yang
 *       membayar dan harus memegang NFT-nya), NFT, jumlah, koin, harga, dan nilai jual kembali tercatat atomik, uang
 *       pesanan itu langsung dibagi;
 *     - penjualan OpenSea (listing harga tetap wallet toko; uang masuk wallet toko): wallet toko memanggil `catatOpenSea`
 *       dengan isi pesanan. Kontrak memeriksa sendiri di Seaport (hash dihitung ulang dari isi pesanan, harus benar-benar
 *       terisi, penjual = wallet toko, unit tidak boleh dicatat dua kali) dan WAJIB menerima di panggilan itu juga TEPAT
 *       uang yang diterima wallet toko dari penjualan itu, lalu membaginya. Fee pasar OpenSea tidak pernah masuk →
 *       ditanggung pembeli. Yang dipercayakan ke wallet toko hanya siapa pembelinya (dari event `OrderFulfilled`).
 *  3. Jual kembali (buyback), tanpa batas waktu: pembeli tercatat mengirim NFT itu ke kontrak ini dari wallet-nya sendiri
 *     (`safeTransferFrom` dengan data = abi.encode(nomor catatan); ERC-1155 batch: abi.encode(uint256[] nomor)). Di
 *     transaksi yang sama kontrak membayar nilai jual kembali catatan itu (pro rata unit) dalam koin yang SAMA dari wallet
 *     BuyBack (lewat izin `approve` USDC/WETH wallet BuyBack ke kontrak ini; ETH dibayar sebagai ETH dari WETH) dan
 *     meneruskan NFT ke wallet toko (museum) untuk dijual lagi. Satu unit tercatat hanya bisa dijual kembali sekali.
 *  4. Nilai jual kembali = TEPAT bagian BuyBack dari uang penjualan itu = 50 % × (uang yang masuk − fee kreator).
 *     Beli di axto.io: 48,75 % harga. Beli di OpenSea: 48,75 % dikurangi separuh fee OpenSea (fee 1 % → 48,25 %).
 *     Persennya tersimpan per catatan (`persenKembali`). Karena setiap catatan dibiayai uang yang benar-benar masuk dan
 *     nilai jual kembalinya ≤ bagian BuyBack dari uang itu, dana BuyBack tidak bisa dikuras walaupun kunci wallet toko bocor.
 *  5. Rem darurat: wallet Owner bisa menjeda buyback (bukan pembagian dana).
 */
contract AxtoKasNFT is ReentrancyGuard, IZoneSeaport, IERC721Receiver, IERC1155Receiver {
    using SafeERC20 for IERC20;

    uint256 public constant BPS = 10_000;
    /// @notice Fee kreator 2,5 % dari harga — seluruhnya milik Owner, tidak ikut dikembalikan.
    uint256 public constant FEE_KREATOR_BPS = 250;
    /// @notice Nilai jual kembali = 50 % dari uang bersih yang masuk (= bagian BuyBack).
    uint256 public constant BAGIAN_KEMBALI_BPS = 5_000;

    address public immutable BUYBACK;
    address public immutable OWNER;
    /// @notice Wallet toko: penjual (offerer) semua pesanan, pencatat penjualan OpenSea, tujuan NFT hasil buyback.
    address public immutable TOKO;
    address public immutable SEAPORT;
    address public immutable WETH;
    address public immutable USDC;
    /// @notice Penerima fee pasar OpenSea: pembayaran ke alamat ini ditanggung pembeli (bukan bagian fee kreator).
    address public immutable PASAR;

    struct Catatan {
        address pembeli;
        uint96 jumlah; // unit yang dibeli (ERC-721 = 1)
        address koleksi;
        uint96 sisa; // unit yang belum dijual kembali
        address koin; // 0 = ETH
        uint96 dibayar; // harga yang dibayar untuk `jumlah` unit (satuan terkecil koin)
        uint256 tokenId;
        uint96 kembali; // nilai jual kembali seluruh `jumlah` unit (= bagian BuyBack dari uang yang masuk)
    }

    /// @notice Hasil hitung satu pencatatan penjualan OpenSea (lihat `hitungOpenSea`).
    struct HitungOS {
        bytes32 orderHash;
        address koin; // 0 = ETH
        uint256 dibayar; // harga yang dibayar pembeli untuk unit itu
        uint256 setor; // uang yang wajib disetor wallet toko = yang ia terima untuk unit itu
        uint256 kreator; // bagian fee kreator di dalam setoran (ke Owner)
        uint256 kembali; // nilai jual kembali catatan ini (bagian BuyBack)
        uint256 sisaUnit; // unit terjual yang belum dicatat (sebelum pencatatan ini)
    }

    /// @dev Isi catatan baru (lihat `_catat`).
    struct Baru {
        address pembeli;
        address koleksi;
        uint256 tokenId;
        uint256 jumlah;
        address koin;
        uint256 dibayar;
        uint256 kembali;
        bytes32 orderHash;
    }

    mapping(uint256 => Catatan) private _catatan;
    uint256 public jumlahCatatan;
    mapping(address => uint256[]) private _milik;
    /// @notice Unit pesanan OpenSea yang sudah dicatat (per hash pesanan) — tidak bisa dicatat dua kali.
    mapping(bytes32 => uint256) public unitTercatat;
    bool public dijeda;

    event Tercatat(
        uint256 indexed nomor,
        address indexed pembeli,
        address indexed koleksi,
        uint256 tokenId,
        uint256 jumlah,
        address koin,
        uint256 dibayar,
        uint256 kembali,
        bytes32 orderHash
    );
    event DijualKembali(
        uint256 indexed nomor,
        address indexed pembeli,
        address indexed koleksi,
        uint256 tokenId,
        uint256 jumlah,
        address koin,
        uint256 kembali
    );
    /// @notice `keOwner` sudah termasuk `kreator` (fee kreator yang diambil dari uang ini untuk Owner).
    event Dibagi(address indexed koin, uint256 keOwner, uint256 keBuyback, uint256 kreator);
    event Jeda(bool dijeda);

    error AlamatTidakSah();
    error BukanSeaport();
    error BukanToko();
    error BukanOwner();
    error FormatPesanan();
    error KoinTidakDiterima();
    error KoinCampur();
    error TanpaBayaran();
    error BukanPemegang();
    error PembeliTidakSah();
    error BelumTerjual();
    error SudahTercatatLewatZone();
    error JumlahSalah();
    error NilaiSalah();
    error TerlaluBesar();
    error CatatanTidakAda();
    error BukanPembeliTercatat();
    error NFTBerbeda();
    error NFTTidakDiterima();
    error BuybackDijeda();

    constructor(
        address buyback_,
        address owner_,
        address toko_,
        address seaport_,
        address weth_,
        address usdc_,
        address pasar_
    ) {
        if (
            buyback_ == address(0) || owner_ == address(0) || toko_ == address(0) || seaport_ == address(0)
                || weth_ == address(0) || usdc_ == address(0) || pasar_ == address(0) || buyback_ == owner_
                || buyback_ == toko_ || owner_ == toko_ || weth_ == usdc_ || pasar_ == buyback_ || pasar_ == owner_
                || pasar_ == toko_
        ) revert AlamatTidakSah();
        BUYBACK = buyback_;
        OWNER = owner_;
        TOKO = toko_;
        SEAPORT = seaport_;
        WETH = weth_;
        USDC = usdc_;
        PASAR = pasar_;
    }

    // ================================================================== 1. pembagian

    /// @notice ETH yang dikirim langsung SELALU dibagi 50/50 di transaksi yang sama (pengirim membayar gas pembagiannya).
    ///         Pengecualian: ETH dari kontrak WETH (buyback ETH dibuka) dan dari Seaport (dibagi `validateOrder` pesanan
    ///         itu sesudah semua pembayaran selesai, supaya fee kreator ke Owner). Kiriman bergas 2.300 (`transfer`/`send`)
    ///         tidak cukup untuk membagi sehingga ditolak — Seaport/OpenSea selalu meneruskan seluruh gas.
    receive() external payable {
        if (msg.sender == WETH || msg.sender == SEAPORT) return;
        _bagi(address(0), msg.value, 0);
    }

    /// @notice Bagi seluruh saldo `koin` (0 = ETH) di kontrak ini 50/50. Siapa saja boleh memanggil; tujuannya tetap.
    function bagi(address koin) external nonReentrant {
        _bagi(koin, _saldo(koin), 0);
    }

    function _saldo(address koin) private view returns (uint256) {
        return koin == address(0) ? address(this).balance : IERC20(koin).balanceOf(address(this));
    }

    /// @dev Bagi `x` satuan `koin`: `kreator` (≤ x) utuh ke Owner, sisanya 50/50 (ganjil → BuyBack).
    function _bagi(address koin, uint256 x, uint256 kreator) private {
        if (x == 0) return;
        uint256 bersih = x - kreator;
        uint256 keBuyback = bersih - bersih / 2;
        uint256 keOwner = x - keBuyback;
        if (koin == address(0)) {
            if (keBuyback != 0) {
                IWETH(WETH).deposit{value: keBuyback}();
                IERC20(WETH).safeTransfer(BUYBACK, keBuyback);
            }
            _kirimEth(OWNER, keOwner);
        } else {
            if (keOwner != 0) IERC20(koin).safeTransfer(OWNER, keOwner);
            if (keBuyback != 0) IERC20(koin).safeTransfer(BUYBACK, keBuyback);
        }
        emit Dibagi(koin, keOwner, keBuyback, kreator);
    }

    /// @dev Kirim ETH; bila penerima menolak ETH, dikirim sebagai WETH (nilai sama) supaya transaksi tidak gagal.
    function _kirimEth(address ke, uint256 x) private {
        if (x == 0) return;
        (bool ok,) = ke.call{value: x}("");
        if (!ok) {
            IWETH(WETH).deposit{value: x}();
            IERC20(WETH).safeTransfer(ke, x);
        }
    }

    /// @dev Fee kreator yang harus diambil dari uang yang masuk (`masuk`) untuk Owner: 2,5 % harga dikurangi yang sudah
    ///      dibayar langsung ke Owner atau ke penerima lain selain fee pasar (`sudah`), paling banyak `masuk`.
    function _feeKreator(uint256 harga, uint256 masuk, uint256 sudah) private pure returns (uint256) {
        uint256 fee = Math.mulDiv(harga, FEE_KREATOR_BPS, BPS);
        return fee > sudah ? Math.min(fee - sudah, masuk) : 0;
    }

    // ================================================================== 2a. zone Seaport (penjualan axto.io)

    function authorizeOrder(ZoneParameters calldata z) external view returns (bytes4) {
        if (msg.sender != SEAPORT) revert BukanSeaport();
        if (z.offerer != TOKO) revert BukanToko();
        return this.authorizeOrder.selector;
    }

    /// @notice Dipanggil Seaport SESUDAH NFT dan uang berpindah: catat pembeli pertama + bagi uang pesanan ini. Pesanan hanya
    ///         sah bila penjualnya wallet toko, menjual tepat satu jenis NFT, semua pembayarannya satu koin (ETH/USDC/WETH)
    ///         hanya ke kontrak ini / Owner / penerima fee pasar, dan ada pembayaran ke kontrak ini. Harga = semua pembayaran.
    function validateOrder(ZoneParameters calldata z) external nonReentrant returns (bytes4) {
        if (msg.sender != SEAPORT) revert BukanSeaport();
        if (z.offerer != TOKO) revert BukanToko();
        if (z.offer.length != 1) revert FormatPesanan();
        SpentItem calldata nft = z.offer[0];
        if (nft.itemType != ItemType.ERC721 && nft.itemType != ItemType.ERC1155) revert FormatPesanan();

        Baru memory b = Baru(z.fulfiller, nft.token, nft.identifier, nft.amount, address(0), 0, 0, z.orderHash);
        (uint256 masuk, uint256 kreator) = _bayaranZone(z.consideration, b);

        // NFT harus diterima wallet yang membayar („Setiap pembelian NFT langsung di kirim ke address pembeli nya“)
        if (nft.itemType == ItemType.ERC721) {
            if (nft.amount != 1 || IERC721(nft.token).ownerOf(nft.identifier) != b.pembeli) revert BukanPemegang();
        } else if (nft.amount == 0 || IERC1155(nft.token).balanceOf(b.pembeli, nft.identifier) < nft.amount) {
            revert BukanPemegang();
        }

        _catat(b);
        // tepat uang pesanan ini yang dibagi (beberapa pesanan dalam satu transaksi Seaport tetap terpisah benar)
        _bagi(b.koin, masuk, kreator);
        return this.validateOrder.selector;
    }

    /// @dev Isi koin, harga (semua pembayaran), dan nilai jual kembali catatan `b` dari pembayaran pesanan zone; kembalikan
    ///      uang yang masuk kontrak ini dan fee kreator yang diambil darinya untuk Owner. Penerima yang sah hanya kontrak ini,
    ///      Owner (fee kreator yang dibayar langsung — tidak diambil lagi), dan penerima fee pasar (ditanggung pembeli).
    ///      Pembayaran ke alamat lain DITOLAK: Seaport mengizinkan pembeli menambah „tip“ ke pesanan, dan tip ke dirinya
    ///      sendiri tidak boleh terbaca sebagai fee kreator yang sudah dibayar (fee 2,5 % tetap milik Owner).
    function _bayaranZone(ReceivedItem[] calldata cs, Baru memory b)
        private
        view
        returns (uint256 masuk, uint256 kreator)
    {
        if (cs.length == 0) revert TanpaBayaran();
        address koin = _koinSah(cs[0].itemType, cs[0].token);
        uint256 harga;
        uint256 sudah;
        for (uint256 i; i < cs.length; ++i) {
            ReceivedItem calldata c = cs[i];
            if (_koinSah(c.itemType, c.token) != koin) revert KoinCampur();
            harga += c.amount;
            if (c.recipient == address(this)) masuk += c.amount;
            else if (c.recipient == OWNER) sudah += c.amount;
            else if (c.recipient != PASAR) revert FormatPesanan();
        }
        kreator = _feeKreator(harga, masuk, sudah);
        if (masuk <= kreator) revert TanpaBayaran();
        b.koin = koin;
        b.dibayar = harga;
        b.kembali = Math.mulDiv(masuk - kreator, BAGIAN_KEMBALI_BPS, BPS);
    }

    function getSeaportMetadata() external pure returns (string memory name, Schema[] memory schemas) {
        return ("AxtoKasNFT", new Schema[](0));
    }

    // ================================================================== 2b. penjualan OpenSea (uang masuk wallet toko)

    /**
     * @notice Wallet toko mencatat pembeli pertama penjualan OpenSea-nya dan menyetor TEPAT uang yang ia terima dari
     *         penjualan itu (ETH lewat `msg.value`; USDC/WETH ditarik dari wallet toko — perlu `approve` wallet toko).
     * @param o isi pesanan Seaport persis seperti yang ditandatangani (hash-nya dihitung ulang di Seaport)
     * @param pembeli penerima NFT menurut event `OrderFulfilled`
     * @param unit unit yang dibeli pembeli ini (ERC-721 = 1)
     */
    function catatOpenSea(OrderComponents calldata o, address pembeli, uint256 unit)
        external
        payable
        nonReentrant
        returns (uint256 nomor)
    {
        if (msg.sender != TOKO) revert BukanToko();
        HitungOS memory x = hitungOpenSea(o, unit);
        unitTercatat[x.orderHash] += unit;
        nomor = _catat(
            Baru(pembeli, o.offer[0].token, o.offer[0].identifierOrCriteria, unit, x.koin, x.dibayar, x.kembali, x.orderHash)
        );
        if (x.koin == address(0)) {
            if (msg.value != x.setor) revert NilaiSalah();
        } else {
            if (msg.value != 0) revert NilaiSalah();
            IERC20(x.koin).safeTransferFrom(TOKO, address(this), x.setor);
        }
        _bagi(x.koin, x.setor, x.kreator);
    }

    /**
     * @notice Hitung (tanpa mengubah apa pun) catatan penjualan OpenSea untuk `unit` unit: hash pesanan, harga yang dibayar
     *         pembeli, uang yang wajib disetor wallet toko, bagian fee kreator di dalamnya, nilai jual kembali, koin, dan
     *         unit yang masih boleh dicatat.
     * @dev Hanya listing harga tetap wallet toko („listing biasa“: tanpa lelang/harga turun, tanpa tawaran). Pembayaran ke
     *      wallet toko = uang yang disetor; ke penerima fee pasar = ditanggung pembeli; ke alamat lain = fee kreator yang
     *      sudah dibayar di tempat lain (mengurangi fee kreator yang diambil dari setoran).
     */
    function hitungOpenSea(OrderComponents calldata o, uint256 unit) public view returns (HitungOS memory x) {
        if (o.offerer != TOKO) revert BukanToko();
        if (o.orderType == OrderType.CONTRACT || o.offer.length != 1) revert FormatPesanan();
        if (
            o.zone == address(this)
                && (o.orderType == OrderType.FULL_RESTRICTED || o.orderType == OrderType.PARTIAL_RESTRICTED)
        ) revert SudahTercatatLewatZone();
        OfferItem calldata nft = o.offer[0];
        if (
            (nft.itemType != ItemType.ERC721 && nft.itemType != ItemType.ERC1155) || nft.startAmount == 0
                || nft.startAmount != nft.endAmount
        ) revert FormatPesanan();

        uint256 total = nft.startAmount;
        (x.orderHash, x.sisaUnit) = _unitTerisi(o, total);
        if (unit == 0 || unit > x.sisaUnit) revert JumlahSalah();

        (address koin, uint256 harga, uint256 masuk, uint256 sudah) = _bayaranOpenSea(o.consideration);
        x.koin = koin;
        x.dibayar = Math.mulDiv(harga, unit, total);
        x.setor = Math.mulDiv(masuk, unit, total);
        x.kreator = _feeKreator(x.dibayar, x.setor, Math.mulDiv(sudah, unit, total));
        if (x.setor <= x.kreator) revert TanpaBayaran();
        x.kembali = Math.mulDiv(x.setor - x.kreator, BAGIAN_KEMBALI_BPS, BPS);
    }

    /// @dev Hash pesanan (dihitung Seaport) dan unit yang sudah terjual tetapi belum dicatat.
    function _unitTerisi(OrderComponents calldata o, uint256 total) private view returns (bytes32 h, uint256 sisa) {
        h = ISeaportBaca(SEAPORT).getOrderHash(o);
        (,, uint256 terisi, uint256 ukuran) = ISeaportBaca(SEAPORT).getOrderStatus(h);
        if (terisi == 0 || ukuran == 0) revert BelumTerjual();
        uint256 unitTerisi = Math.mulDiv(total, terisi, ukuran);
        uint256 sudah = unitTercatat[h];
        sisa = unitTerisi > sudah ? unitTerisi - sudah : 0;
    }

    /// @dev Koin (satu jenis), harga total, uang yang diterima wallet toko, dan yang sudah dibayar ke penerima lain selain
    ///      fee pasar. Harga harus tetap (startAmount = endAmount) dan tidak ada pembayaran ke kontrak ini (pesanan yang
    ///      membayar kontrak ini dicatat lewat zone).
    function _bayaranOpenSea(ConsiderationItem[] calldata cs)
        private
        view
        returns (address koin, uint256 harga, uint256 masuk, uint256 sudah)
    {
        if (cs.length == 0) revert TanpaBayaran();
        koin = _koinSah(cs[0].itemType, cs[0].token);
        for (uint256 i; i < cs.length; ++i) {
            ConsiderationItem calldata c = cs[i];
            if (_koinSah(c.itemType, c.token) != koin) revert KoinCampur();
            if (c.startAmount != c.endAmount || c.recipient == address(this)) revert FormatPesanan();
            harga += c.startAmount;
            if (c.recipient == TOKO) masuk += c.startAmount;
            else if (c.recipient != PASAR) sudah += c.startAmount;
        }
    }

    // ================================================================== catatan

    function _koinSah(ItemType t, address token) private view returns (address) {
        if (t == ItemType.NATIVE && token == address(0)) return address(0);
        if (t == ItemType.ERC20 && (token == USDC || token == WETH)) return token;
        revert KoinTidakDiterima();
    }

    function _catat(Baru memory b) private returns (uint256 nomor) {
        if (
            b.pembeli == address(0) || b.pembeli == TOKO || b.pembeli == BUYBACK || b.pembeli == OWNER
                || b.pembeli == address(this)
        ) revert PembeliTidakSah();
        if (b.jumlah == 0) revert JumlahSalah();
        if (b.jumlah > type(uint96).max || b.dibayar > type(uint96).max || b.kembali > b.dibayar) revert TerlaluBesar();
        nomor = ++jumlahCatatan;
        _catatan[nomor] = Catatan(
            b.pembeli,
            uint96(b.jumlah),
            b.koleksi,
            uint96(b.jumlah),
            b.koin,
            uint96(b.dibayar),
            b.tokenId,
            uint96(b.kembali)
        );
        _milik[b.pembeli].push(nomor);
        emit Tercatat(nomor, b.pembeli, b.koleksi, b.tokenId, b.jumlah, b.koin, b.dibayar, b.kembali, b.orderHash);
    }

    function catatan(uint256 nomor) external view returns (Catatan memory) {
        return _catatan[nomor];
    }

    function jumlahCatatanMilik(address pembeli) external view returns (uint256) {
        return _milik[pembeli].length;
    }

    /// @notice Nomor catatan milik `pembeli` (urut waktu), mulai indeks `mulai`, paling banyak `batas` buah.
    function catatanMilik(address pembeli, uint256 mulai, uint256 batas) external view returns (uint256[] memory out) {
        uint256[] storage semua = _milik[pembeli];
        if (mulai >= semua.length) return new uint256[](0);
        uint256 akhir = Math.min(semua.length, mulai + batas);
        out = new uint256[](akhir - mulai);
        for (uint256 i = mulai; i < akhir; ++i) out[i - mulai] = semua[i];
    }

    /// @notice Uang yang dibayarkan bila `unit` unit catatan `nomor` dijual kembali (pro rata dari nilai jual kembali).
    function hargaKembali(uint256 nomor, uint256 unit) public view returns (uint256) {
        Catatan storage c = _catatan[nomor];
        if (c.jumlah == 0) return 0;
        return Math.mulDiv(c.kembali, unit, c.jumlah);
    }

    /// @notice Persen bersih yang diterima pembeli bila menjual kembali, dalam basis poin (4875 = 48,75 %).
    function persenKembali(uint256 nomor) external view returns (uint256) {
        Catatan storage c = _catatan[nomor];
        return c.dibayar == 0 ? 0 : Math.mulDiv(c.kembali, BPS, c.dibayar);
    }

    /// @notice Dana buyback yang bisa dipakai kontrak ini untuk `koin` (0 = ETH, dibayar dari WETH wallet BuyBack).
    function danaBuyback(address koin) external view returns (uint256) {
        IERC20 t = IERC20(koin == address(0) ? WETH : koin);
        return Math.min(t.balanceOf(BUYBACK), t.allowance(BUYBACK, address(this)));
    }

    // ================================================================== 3. jual kembali (buyback)

    function onERC721Received(address operator, address dari, uint256 tokenId, bytes calldata data)
        external
        nonReentrant
        returns (bytes4)
    {
        _jualKembali(abi.decode(data, (uint256)), operator, dari, tokenId, 1, false);
        return this.onERC721Received.selector;
    }

    function onERC1155Received(address operator, address dari, uint256 id, uint256 unit, bytes calldata data)
        external
        nonReentrant
        returns (bytes4)
    {
        _jualKembali(abi.decode(data, (uint256)), operator, dari, id, unit, true);
        return this.onERC1155Received.selector;
    }

    function onERC1155BatchReceived(
        address operator,
        address dari,
        uint256[] calldata ids,
        uint256[] calldata units,
        bytes calldata data
    ) external nonReentrant returns (bytes4) {
        uint256[] memory nomor = abi.decode(data, (uint256[]));
        if (nomor.length != ids.length || ids.length != units.length || ids.length == 0) revert JumlahSalah();
        for (uint256 i; i < ids.length; ++i) _jualKembali(nomor[i], operator, dari, ids[i], units[i], true);
        return this.onERC1155BatchReceived.selector;
    }

    /// @dev Dipanggil koleksi NFT (msg.sender) sesudah NFT berpindah ke kontrak ini.
    function _jualKembali(uint256 nomor, address operator, address dari, uint256 tokenId, uint256 unit, bool erc1155)
        private
    {
        if (dijeda) revert BuybackDijeda();
        Catatan storage c = _catatan[nomor];
        if (c.pembeli == address(0)) revert CatatanTidakAda();
        // hanya pembeli tercatat, mengirim sendiri dari wallet-nya
        if (dari != c.pembeli || operator != dari) revert BukanPembeliTercatat();
        if (msg.sender != c.koleksi || tokenId != c.tokenId) revert NFTBerbeda();
        if (unit == 0 || unit > c.sisa) revert JumlahSalah();
        if (erc1155) {
            if (IERC1155(msg.sender).balanceOf(address(this), tokenId) < unit) revert NFTTidakDiterima();
        } else if (IERC721(msg.sender).ownerOf(tokenId) != address(this)) {
            revert NFTTidakDiterima();
        }

        uint256 kembali = hargaKembali(nomor, unit);
        c.sisa -= uint96(unit);
        address koin = c.koin;
        emit DijualKembali(nomor, dari, msg.sender, tokenId, unit, koin, kembali);

        // NFT kembali ke museum (wallet toko) untuk dijual lagi
        if (erc1155) IERC1155(msg.sender).safeTransferFrom(address(this), TOKO, tokenId, unit, "");
        else IERC721(msg.sender).transferFrom(address(this), TOKO, tokenId);

        // dibayar dari wallet BuyBack dalam koin yang sama
        if (kembali == 0) return;
        if (koin == address(0)) {
            IERC20(WETH).safeTransferFrom(BUYBACK, address(this), kembali);
            IWETH(WETH).withdraw(kembali);
            _kirimEth(dari, kembali);
        } else {
            IERC20(koin).safeTransferFrom(BUYBACK, dari, kembali);
        }
    }

    // ================================================================== 5. rem darurat & NFT nyasar

    /// @notice Wallet Owner menjeda / membuka buyback (pembagian dana tidak bisa dijeda).
    function jeda(bool ya) external {
        if (msg.sender != OWNER) revert BukanOwner();
        dijeda = ya;
        emit Jeda(ya);
    }

    /// @notice NFT yang terkirim tanpa nomor catatan (mis. `transferFrom` biasa) diteruskan ke wallet toko. Siapa saja
    ///         boleh memanggil; tujuannya tetap. `unit` 0 = ERC-721.
    function teruskanNFT(address koleksi, uint256 tokenId, uint256 unit) external nonReentrant {
        if (koleksi == WETH || koleksi == USDC) revert NFTBerbeda();
        if (unit == 0) {
            if (IERC721(koleksi).ownerOf(tokenId) != address(this)) revert NFTTidakDiterima();
            IERC721(koleksi).transferFrom(address(this), TOKO, tokenId);
        } else {
            if (IERC1155(koleksi).balanceOf(address(this), tokenId) < unit) revert NFTTidakDiterima();
            IERC1155(koleksi).safeTransferFrom(address(this), TOKO, tokenId, unit, "");
        }
    }

    function supportsInterface(bytes4 id) external pure override returns (bool) {
        return id == type(IZoneSeaport).interfaceId || id == type(IERC1155Receiver).interfaceId
            || id == type(IERC721Receiver).interfaceId || id == type(IERC165).interfaceId;
    }
}
